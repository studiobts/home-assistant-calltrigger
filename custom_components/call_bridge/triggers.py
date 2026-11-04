"""Simple triggers and conditions configured from the panel.

Supported trigger kinds:
- ``state``: an entity changes state, optionally ``from`` / ``to`` a value;
- ``numeric``: a numeric state enters the range set by ``above`` / ``below``;
- ``pressed``: an ``event`` or ``button`` entity is pressed (its state, a
  timestamp, changes);
- ``event``: an event of ``event_type`` is fired, optionally with
  ``event_data`` matching a subset of its data.

Supported condition kinds (all must be true):
- ``state``: an entity is in ``state``;
- ``time``: the local time is between ``after`` and ``before`` ("HH:MM",
  ranges across midnight are allowed).

Anything more complex is done with an automation calling the
``call_bridge.trigger_call`` service.
"""

from __future__ import annotations

from collections.abc import Callable
from datetime import time
from typing import Any

from homeassistant.const import STATE_UNAVAILABLE, STATE_UNKNOWN
from homeassistant.core import (
    CALLBACK_TYPE,
    Event,
    EventStateChangedData,
    HomeAssistant,
    State,
    callback,
)
from homeassistant.helpers.event import async_track_state_change_event
from homeassistant.util import dt as dt_util

from .models import CallDefinition, ConditionConfig, TriggerConfig

INVALID_STATES = (STATE_UNAVAILABLE, STATE_UNKNOWN)

# Called with the definition id and a description of what fired.
FireCallback = Callable[[str, dict[str, Any]], None]


def _is_valid(state: State | None) -> bool:
    return state is not None and state.state not in INVALID_STATES


def _in_range(state: State | None, trigger: TriggerConfig) -> bool:
    try:
        value = float(state.state)  # type: ignore[union-attr]
    except (AttributeError, ValueError):
        return False
    above, below = trigger.get("above"), trigger.get("below")
    return (above is None or value > above) and (below is None or value < below)


def _state_matches(trigger: TriggerConfig, event: Event[EventStateChangedData]) -> bool:
    """Return True if a state change matches a trigger."""
    old, new = event.data["old_state"], event.data["new_state"]
    kind = trigger["kind"]

    if kind == "pressed":
        return _is_valid(new) and (old is None or old.state != new.state)  # type: ignore[union-attr]

    if kind == "numeric":
        return _in_range(new, trigger) and not _in_range(old, trigger)

    # kind == "state": ignore attribute-only updates.
    if old is None or new is None or old.state == new.state:
        return False
    to_state, from_state = trigger.get("to"), trigger.get("from")
    # Without explicit values, transitions from/to unavailable are noise.
    if to_state is None and new.state in INVALID_STATES:
        return False
    if from_state is None and old.state in INVALID_STATES:
        return False
    return (to_state is None or new.state == to_state) and (
        from_state is None or old.state == from_state
    )


def conditions_met(hass: HomeAssistant, conditions: list[ConditionConfig]) -> bool:
    """Return True if every condition is satisfied."""
    for condition in conditions:
        if condition["kind"] == "state":
            state = hass.states.get(condition["entity_id"])
            if state is None or state.state != condition["state"]:
                return False
        elif condition["kind"] == "time":
            now = dt_util.now().time()
            after = time.fromisoformat(condition.get("after", "00:00"))
            before = time.fromisoformat(condition.get("before", "23:59:59"))
            inside = (
                after <= now < before if after <= before else not before <= now < after
            )
            if not inside:
                return False
    return True


class TriggerManager:
    """Listen to the triggers of every enabled call definition."""

    def __init__(self, hass: HomeAssistant, on_fire: FireCallback) -> None:
        """Initialize the manager."""
        self._hass = hass
        self._on_fire = on_fire
        self._unsubs: list[CALLBACK_TYPE] = []

    @callback
    def async_update(self, definitions: list[CallDefinition]) -> None:
        """Replace all listeners with the ones of ``definitions``."""
        self.async_stop()
        for definition in definitions:
            if not definition.get("enabled", True):
                continue
            for trigger in definition.get("triggers", []):
                self._unsubs.append(self._listen(definition, trigger))

    @callback
    def async_stop(self) -> None:
        """Remove all listeners."""
        while self._unsubs:
            self._unsubs.pop()()

    @callback
    def _listen(
        self, definition: CallDefinition, trigger: TriggerConfig
    ) -> CALLBACK_TYPE:
        definition_id = definition["id"]
        conditions = definition.get("conditions", [])

        @callback
        def fire(source: dict[str, Any]) -> None:
            if conditions_met(self._hass, conditions):
                self._on_fire(definition_id, source)

        if trigger["kind"] == "event":
            expected = trigger.get("event_data", {})

            @callback
            def on_event(event: Event) -> None:
                if all(event.data.get(k) == v for k, v in expected.items()):
                    fire({"trigger": "event", "event_type": event.event_type})

            return self._hass.bus.async_listen(trigger["event_type"], on_event)

        @callback
        def on_state(event: Event[EventStateChangedData]) -> None:
            if _state_matches(trigger, event):
                fire({"trigger": trigger["kind"], "entity_id": event.data["entity_id"]})

        return async_track_state_change_event(
            self._hass, trigger["entity_id"], on_state
        )
