"""Lifecycle of the calls.

    ringing ──answer──▶ answered ──hangup──▶ ended
       │    (first device answering; the others stop ringing and show who)
       │
       ├── every device declined ──▶ declined
       ├── timeout (after escalation) ──▶ missed
       └── cancel (service / automation) ──▶ cancelled

A call with a single screen (``options.single_screen``) has the same states, but
nothing opens after an answer: a phone confirms or declines, and both are kept
as its feedback. The first confirmation answers the call. If the call keeps
ringing after an answer (``ring.broadcast``), every phone gives its own
feedback: the call ends when all did and none still shows it, or at the ring
timeout.

The definition used by a call is copied when the call starts, so editing it in
the panel does not change calls that are already ringing.
"""

from __future__ import annotations

from collections import deque
from collections.abc import Callable
import copy
import json
import logging
import secrets
import time
from typing import Any

from homeassistant.core import Context, HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers.event import async_call_later
from homeassistant.util import dt as dt_util

from . import data_sources, streams, timing
from .const import (
    DEFAULT_COOLDOWN,
    DEFAULT_RING_TIMEOUT,
    DOMAIN,
    EVENT_ACTION_EXECUTED,
    EVENT_CALL_ANSWERED,
    EVENT_CALL_DECLINED,
    EVENT_CALL_ENDED,
    EVENT_CALL_FEEDBACK,
    EVENT_CALL_MISSED,
    EVENT_CALL_STARTED,
    EVENT_CALL_TIMING,
    HISTORY_SIZE,
    IMAGE_RETENTION,
    PUSH_CALL_CANCELLED,
    PUSH_INCOMING_CALL,
)
from .devices import DeviceManager
from .history import CallHistory, call_record
from .models import (
    ActionConfig,
    Call,
    CallDefinition,
    CallState,
    Device,
    is_single_screen,
)
from .relay import RelayClient
from .store import CallTriggerStore

_LOGGER = logging.getLogger(__name__)

# Rendered texts are sent inside the push (so the ringing screen can show them
# before anything is downloaded) only while they stay under this size.
MAX_PUSH_TEXTS_BYTES = 1500

CallListener = Callable[[Call], None]


class CallError(HomeAssistantError):
    """A call command cannot be executed."""


class CallManager:
    """Start calls, track their state and notify the devices."""

    def __init__(
        self,
        hass: HomeAssistant,
        store: CallTriggerStore,
        devices: DeviceManager,
        relay: RelayClient,
        stored_history: CallHistory,
    ) -> None:
        """Initialize the manager."""
        self._hass = hass
        self._store = store
        self._stored_history = stored_history
        self._devices = devices
        self._relay = relay
        # Running and recently ended calls, by id.
        self.calls: dict[str, Call] = {}
        self._definitions: dict[str, CallDefinition] = {}
        # Ids of the calls kept in memory, oldest first.
        self._history: deque[str] = deque()
        self._last_start: dict[str, float] = {}
        self._listeners: dict[str, list[CallListener]] = {}

    # Queries ---------------------------------------------------------------

    def get_definition(self, call: Call) -> CallDefinition:
        """Return the definition copied when ``call`` started."""
        return self._definitions[call.id]

    def history(self) -> list[dict[str, Any]]:
        """Return the calls of the history, newest first.

        With the stored history: the running calls, then the stored ones.
        Without it: the calls kept in memory since the last restart.
        """
        calls = [self.calls[call_id] for call_id in reversed(self._history)]
        if not self._stored_history.enabled:
            return [call_record(c, self._definitions[c.id]) for c in calls]
        return [
            call_record(c, self._definitions[c.id]) for c in calls if c.is_active
        ] + self._stored_history.records()

    def get_for_device(self, call_id: str, device: Device) -> Call:
        """Return a call ``device`` took part in, or raise."""
        call = self.calls.get(call_id)
        if call is None or device.id not in call.device_ids:
            raise CallError("Unknown call")
        return call

    @callback
    def async_listen(self, call_id: str, listener: CallListener) -> Callable[[], None]:
        """Call ``listener`` on every change of a call (an ended call does not
        change anymore: nothing is registered).
        """
        call = self.calls.get(call_id)
        if call is None or not call.is_active:
            return lambda: None
        listeners = self._listeners.setdefault(call_id, [])
        listeners.append(listener)
        return lambda: listeners.remove(listener)

    # Start -----------------------------------------------------------------

    async def async_start(
        self,
        definition_id: str,
        variables: dict[str, Any] | None = None,
        overrides: dict[str, Any] | None = None,
        *,
        source: dict[str, Any] | None = None,
        trigger: dict[str, Any] | None = None,
        only_device: Device | None = None,
        triggered_at: float | None = None,
    ) -> Call | None:
        """Start a call. Return None if the cooldown is still running.

        ``only_device`` restricts the call to one device (test calls), without
        escalation: no other phone rings.
        ``triggered_at`` is when the trigger fired (ms, latency tracing);
        calls started otherwise count from now.
        """
        if self._store.settings["diagnostics"]["trace_latency"]:
            trace = timing.new_trace(triggered_at or timing.now_ms())
        else:
            trace = None
        definition = copy.deepcopy(self._store.definitions[definition_id])
        ring = definition.get("ring", {})

        now = time.monotonic()
        if only_device is None:
            cooldown = ring.get("cooldown", DEFAULT_COOLDOWN)
            if now - self._last_start.get(definition_id, -cooldown) < cooldown:
                _LOGGER.debug("Call %s skipped: cooldown", definition_id)
                return None
            self._last_start[definition_id] = now
        else:
            ring["escalation"] = None

        targets = (
            [only_device]
            if only_device
            else self._devices.resolve_targets(definition.get("targets"))
        )
        if not any(device.relay_token for device in targets):
            _LOGGER.warning(
                "Call %s rings no phone: none of its recipients is paired and"
                " can receive pushes",
                definition_id,
            )
        call = Call(
            id=secrets.token_hex(8),
            definition_id=definition_id,
            state=CallState.RINGING,
            started_at=dt_util.utcnow().isoformat(),
            device_ids={device.id for device in targets},
            variables=variables or {},
            trigger=trigger or {},
            overrides=overrides or {},
            timing=trace,
        )
        self._definitions[call.id] = definition
        self._add_to_history(call)
        self._prepare_streams(call, definition)

        # Texts and entity lists are immediate; snapshots may take seconds with
        # a slow camera, so the phones ring first and receive them as a call
        # update (subscribe_call) as soon as they are ready.
        sources = definition.get("data_sources", [])
        data_sources.collect_now(self._hass, call, sources)
        self._schedule_timeout(call, ring.get("timeout", DEFAULT_RING_TIMEOUT))
        self._fire(EVENT_CALL_STARTED, call, extra={"source": source or {}})
        if data_sources.has_snapshots(sources):
            self._hass.async_create_background_task(
                self._async_collect_snapshots(call, sources),
                f"{DOMAIN} snapshots {call.id}",
            )
        await self._push_incoming(call, targets)
        return call

    async def _async_collect_snapshots(
        self, call: Call, sources: list[dict[str, Any]]
    ) -> None:
        """Take the snapshots of a call, then tell the subscribed phones."""
        await data_sources.async_collect_snapshots(self._hass, call, sources)
        self._notify(call)

    @callback
    def _prepare_streams(self, call: Call, definition: CallDefinition) -> None:
        """Start the camera streams now, so they are ready when the phone asks."""
        ring = definition.get("ring", {})
        ringing = ring.get("timeout", DEFAULT_RING_TIMEOUT)
        if escalation := ring.get("escalation"):
            ringing += escalation.get(
                "timeout", ring.get("timeout", DEFAULT_RING_TIMEOUT)
            )
        for entity_id in streams.cameras_for(definition, call.overrides):
            self._hass.async_create_background_task(
                streams.async_prepare(self._hass, entity_id, ringing),
                f"{DOMAIN} stream {entity_id}",
            )

    async def _push_incoming(
        self, call: Call, devices: list[Device], escalation: bool = False
    ) -> None:
        definition = self._definitions[call.id]
        payload: dict[str, Any] = {
            "call_id": call.id,
            "definition_id": call.definition_id,
            "config_version": self._store.config_version,
            "priority": definition.get("priority", "normal"),
        }
        if escalation:
            # Pro feature: Free phones ignore it (the app applies the plan).
            payload["escalation"] = True
        if call.timing is not None:
            # The phones record when each step happens and report it.
            payload["trace"] = True
        texts = {k: v for k, v in call.data.items() if isinstance(v, str)}
        if len(json.dumps(texts).encode()) <= MAX_PUSH_TEXTS_BYTES:
            payload["texts"] = texts
        await self._relay.async_push_many(
            devices,
            PUSH_INCOMING_CALL,
            payload,
            high_priority=True,
            traces=None if call.timing is None else call.timing["devices"],
        )

    async def _push_cancelled(
        self, call: Call, exclude: str | None = None, broadcast: bool = False
    ) -> None:
        devices = [
            device
            for device_id in call.device_ids
            if device_id != exclude
            and device_id not in call.declined_by
            and (device := self._devices.get_active(device_id))
        ]
        payload: dict[str, Any] = {"call_id": call.id, "state": call.state}
        if call.state == CallState.ANSWERED:
            # Shown by the other phones ("Marco answered").
            payload["answered_by_name"] = call.answered_by_name
        if broadcast:
            # Pro phones keep ringing, Free phones stop (the app applies the plan).
            payload["broadcast"] = True
        await self._relay.async_push_many(
            devices, PUSH_CALL_CANCELLED, payload, high_priority=True
        )

    # Device commands -------------------------------------------------------

    async def async_answer(self, call: Call, device: Device) -> None:
        """Answer a call from ``device``: the first device answering takes it.

        A device answering a call already answered elsewhere (two answers at
        the same time, or joining a broadcast call) changes nothing: it gets
        the call, which says who answered.
        """
        # Read before the state check: no await may run between the check and
        # the change, so only one of two simultaneous answers wins.
        name = await self._answerer_name(device)
        single = is_single_screen(self._definitions[call.id])
        if single and call.is_active and device.id not in call.feedback:
            call.viewing.add(device.id)
            self._add_feedback(call, device, name, "confirmed")
        if call.state == CallState.ANSWERED:
            return
        if call.state != CallState.RINGING:
            raise CallError("The call is not ringing")
        call.state = CallState.ANSWERED
        call.answered_by = device.id
        call.answered_by_name = name
        broadcast = self._is_broadcast(call)
        if not (single and broadcast):
            # Otherwise the other phones ring on, and nobody hangs up for them.
            self._cancel_timeout(call)
        self._fire(EVENT_CALL_ANSWERED, call, device, extra={"answered_by_name": name})
        await self._push_cancelled(call, exclude=device.id, broadcast=broadcast)

    async def _answerer_name(self, device: Device) -> str:
        """Name of the Home Assistant user owning ``device``, or the phone name."""
        user = await self._hass.auth.async_get_user(device.user_id)
        return user.name if user and user.name else device.name

    async def async_decline(self, call: Call, device: Device) -> None:
        """Decline a ringing call on ``device``."""
        if is_single_screen(self._definitions[call.id]):
            await self._async_decline_single(call, device)
            return
        if call.state != CallState.RINGING:
            return
        call.declined_by.add(device.id)
        self._notify(call)
        if call.declined_by >= call.device_ids:
            await self._async_finish(call, CallState.DECLINED, EVENT_CALL_DECLINED)

    async def _async_decline_single(self, call: Call, device: Device) -> None:
        """Decline a single screen call, also after another phone confirmed it."""
        name = await self._answerer_name(device)
        if not call.is_active or device.id in call.feedback:
            return
        call.declined_by.add(device.id)
        self._add_feedback(call, device, name, "declined")
        if call.state == CallState.ANSWERED:
            await self._async_finish_if_complete(call)
        elif call.declined_by >= call.device_ids:
            await self._async_finish(call, CallState.DECLINED, EVENT_CALL_DECLINED)

    async def async_hangup(self, call: Call, device: Device) -> None:
        """End a call from ``device``.

        A single screen call that keeps ringing after an answer goes on for
        the other phones: only ``device`` leaves it.
        """
        if not call.is_active:
            return
        answered = call.state == CallState.ANSWERED
        if answered and is_single_screen(self._definitions[call.id]):
            call.viewing.discard(device.id)
            if self._is_broadcast(call):
                await self._async_finish_if_complete(call)
            else:
                # The answer already stopped the other phones; another push
                # would remove their notice of who answered.
                await self._async_finish(call, CallState.ENDED, None, push=False)
            return
        await self._async_finish(call, CallState.ENDED, None, exclude=device.id)

    async def _async_finish_if_complete(self, call: Call) -> None:
        """End an answered single screen call once every phone is done with it."""
        if self._is_broadcast(call) and (
            call.feedback.keys() >= call.device_ids and not call.viewing
        ):
            await self._async_finish(call, CallState.ENDED, None)

    def _is_broadcast(self, call: Call) -> bool:
        """Whether the call keeps ringing on the other phones after an answer."""
        return self._definitions[call.id].get("ring", {}).get("broadcast", False)

    @callback
    def _add_feedback(
        self, call: Call, device: Device, name: str, feedback: str
    ) -> None:
        """Keep and announce what a phone replied to a single screen call."""
        call.feedback[device.id] = {
            "name": name,
            "feedback": feedback,
            "at": dt_util.utcnow().isoformat(),
        }
        self._fire(
            EVENT_CALL_FEEDBACK,
            call,
            device,
            extra={"feedback": feedback, "name": name},
        )

    async def async_run_action(
        self, call: Call, device: Device, action_id: str, code: str | None
    ) -> None:
        """Run a configured action. Only actions of the definition can run."""
        if not call.is_active:
            raise CallError("The call has ended")
        action = next(
            (
                a
                for a in self._definitions[call.id].get("actions", [])
                if a["id"] == action_id
            ),
            None,
        )
        if action is None:
            raise CallError("Unknown action")
        allowed = action.get("device_ids")
        if allowed and device.id not in allowed:
            raise CallError("Action not allowed on this device")

        kind = action["kind"]
        if kind == "perform":
            await self._perform(action, device, code)
        elif kind == "script":
            await self._run_script(call, action, device, code)
        elif kind == "acknowledge":
            if call.state == CallState.RINGING or is_single_screen(
                self._definitions[call.id]
            ):
                await self.async_answer(call, device)
        elif kind != "hangup":
            raise CallError("This action is handled by the app")

        self._fire(EVENT_ACTION_EXECUTED, call, device, extra={"action_id": action_id})
        if call.is_active and (
            kind == "hangup" or action.get("close_call_after", False)
        ):
            # These buttons end the call for every phone.
            await self._async_finish(call, CallState.ENDED, None, exclude=device.id)

    async def _perform(
        self, action: ActionConfig, device: Device, code: str | None
    ) -> None:
        """Perform the Home Assistant action of a button, as a dashboard does."""
        perform = action.get("perform", {})
        domain, service = perform.get("perform_action", ".").split(".", 1)
        if not self._hass.services.has_service(domain, service):
            raise CallError("The Home Assistant action of this button does not exist")
        data = dict(perform.get("data") or {})
        if action.get("requires_code"):
            data["code"] = code
        # Performed as the user owning the device, as the scripts below.
        await self._hass.services.async_call(
            domain,
            service,
            data,
            blocking=True,
            context=Context(user_id=device.user_id),
            target=perform.get("target") or None,
        )

    async def _run_script(
        self, call: Call, action: ActionConfig, device: Device, code: str | None
    ) -> None:
        """Start the script of a button, without waiting for its end.

        Variables passed to the script: ``code`` (typed in the app), ``call``
        (the call, including its collected data), ``trigger`` (as in an
        automation) and the variables passed to ``calltrigger.trigger_call``.
        """
        entity_id = action.get("script", "")
        if self._hass.states.get(entity_id) is None:
            raise CallError("The script of this action does not exist")
        # The script runs as the user owning the device, so Home Assistant
        # applies that user's permissions to the entities it controls.
        await self._hass.services.async_call(
            "script",
            "turn_on",
            {
                "entity_id": entity_id,
                "variables": {
                    **call.template_variables,
                    "code": code,
                    "call": call.as_dict(),
                },
            },
            blocking=True,
            context=Context(user_id=device.user_id),
        )

    @callback
    def async_report_timing(
        self, call: Call, device: Device, report: dict[str, Any]
    ) -> None:
        """Store the latency report of a phone and fire it on the bus.

        Only the first report of each phone counts; untraced calls ignore it.
        """
        if call.timing is None:
            return
        device_trace = call.timing["devices"].get(device.id)
        if device_trace is None or "phone" in device_trace:
            return
        timing.apply_phone_report(device_trace, report)
        if not call.is_active:
            # Reported after the end (the app was closed): save it too.
            self._stored_history.async_record(call, self._definitions[call.id])
        self._hass.bus.async_fire(
            EVENT_CALL_TIMING,
            {
                "call_id": call.id,
                "definition_id": call.definition_id,
                "device_id": device.id,
                **timing.summarize(call.timing, device.id),
            },
        )

    # Automation commands ----------------------------------------------------

    async def async_cancel_all(self) -> None:
        """Cancel every running call (integration unloaded): phones stop ringing."""
        for call in list(self.calls.values()):
            if call.is_active:
                await self._async_finish(call, CallState.CANCELLED, None)

    async def async_cancel_definition(self, definition_id: str) -> None:
        """Cancel every running call of a definition."""
        for call in list(self.calls.values()):
            if call.definition_id == definition_id and call.is_active:
                await self._async_finish(call, CallState.CANCELLED, None)

    # Timeout and escalation -------------------------------------------------

    @callback
    def _schedule_timeout(self, call: Call, delay: float) -> None:
        async def on_timeout(_now: Any) -> None:
            call.unsub_timeout = None
            await self._async_timeout(call)

        call.unsub_timeout = async_call_later(self._hass, delay, on_timeout)

    @callback
    def _cancel_timeout(self, call: Call) -> None:
        if call.unsub_timeout:
            call.unsub_timeout()
            call.unsub_timeout = None

    async def _async_timeout(self, call: Call) -> None:
        if call.state == CallState.ANSWERED:
            # Single screen call that kept ringing on the other phones.
            await self._async_finish(call, CallState.ENDED, None)
            return
        if call.state != CallState.RINGING:
            return
        ring = self._definitions[call.id].get("ring", {})
        escalation = ring.get("escalation")
        if escalation and not call.escalated:
            call.escalated = True
            new_devices = [
                d
                for d in self._devices.resolve_targets(escalation.get("targets"))
                if d.id not in call.device_ids
            ]
            if new_devices:
                call.device_ids.update(d.id for d in new_devices)
                self._schedule_timeout(
                    call,
                    escalation.get(
                        "timeout", ring.get("timeout", DEFAULT_RING_TIMEOUT)
                    ),
                )
                self._notify(call)
                await self._push_incoming(call, new_devices, escalation=True)
                return
        await self._async_finish(call, CallState.MISSED, EVENT_CALL_MISSED)

    # Helpers ---------------------------------------------------------------

    async def _async_finish(
        self,
        call: Call,
        state: CallState,
        event: str | None,
        exclude: str | None = None,
        push: bool = True,
    ) -> None:
        """Move a call to a final state and stop it on every device.

        Without ``push`` only the phones with the call on screen are told.
        """
        self._cancel_timeout(call)
        call.state = state
        call.ended_at = dt_util.utcnow().isoformat()
        self._stored_history.async_record(call, self._definitions[call.id])
        if event:
            self._fire(event, call)
        self._fire(EVENT_CALL_ENDED, call, extra={"final_state": state})
        if push:
            await self._push_cancelled(call, exclude=exclude)
        self._listeners.pop(call.id, None)

        @callback
        def drop_images(_now: Any) -> None:
            call.unsub_images = None
            call.images.clear()

        call.unsub_images = async_call_later(self._hass, IMAGE_RETENTION, drop_images)

    @callback
    def _add_to_history(self, call: Call) -> None:
        self.calls[call.id] = call
        self._history.append(call.id)
        while len(self._history) > HISTORY_SIZE:
            old_id = self._history[0]
            if self.calls[old_id].is_active:
                break  # Never forget a running call.
            self._history.popleft()
            old = self.calls.pop(old_id)
            self._definitions.pop(old_id)
            if old.unsub_images:
                old.unsub_images()

    @callback
    def _notify(self, call: Call) -> None:
        for listener in list(self._listeners.get(call.id, [])):
            listener(call)

    @callback
    def _fire(
        self,
        event_type: str,
        call: Call,
        device: Device | None = None,
        extra: dict[str, Any] | None = None,
    ) -> None:
        """Fire a bus event and notify the subscribed devices."""
        data = {
            "call_id": call.id,
            "definition_id": call.definition_id,
            "state": call.state,
            **(extra or {}),
        }
        if device:
            data |= {"device_id": device.id, "user_id": device.user_id}
        self._hass.bus.async_fire(event_type, data)
        self._notify(call)

    @callback
    def async_shutdown(self) -> None:
        """Stop every timer (integration unload)."""
        for call in self.calls.values():
            self._cancel_timeout(call)
            if call.unsub_images:
                call.unsub_images()
                call.unsub_images = None
        self._listeners.clear()
