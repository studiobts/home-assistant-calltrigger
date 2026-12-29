"""Describe the CallTrigger events in the Home Assistant logbook.

The events are recorded by the recorder of Home Assistant, which also decides
how long they are kept (``purge_keep_days``).
"""

from __future__ import annotations

from collections.abc import Callable
from typing import Any

from homeassistant.components.logbook import (
    LOGBOOK_ENTRY_MESSAGE,
    LOGBOOK_ENTRY_NAME,
)
from homeassistant.core import Event, HomeAssistant, callback

from .const import (
    DOMAIN,
    EVENT_ACTION_EXECUTED,
    EVENT_CALL_ANSWERED,
    EVENT_CALL_DECLINED,
    EVENT_CALL_ENDED,
    EVENT_CALL_FEEDBACK,
    EVENT_CALL_MISSED,
    EVENT_CALL_STARTED,
    EVENT_CALL_TIMING,
)
from .runtime import get_runtime

MESSAGES = {
    EVENT_CALL_STARTED: "started ringing",
    EVENT_CALL_DECLINED: "declined on every phone",
    EVENT_CALL_MISSED: "missed",
}


@callback
def async_describe_events(
    hass: HomeAssistant,
    async_describe_event: Callable[[str, str, Callable[[Event], dict[str, str]]], None],
) -> None:
    """Describe the call events."""

    def names(data: dict[str, Any]) -> tuple[str, str, dict[str, Any]]:
        """Current name of the call and of the phone (ids when unknown)."""
        runtime = get_runtime(hass)
        definition = (
            runtime.store.definitions.get(data["definition_id"]) if runtime else None
        ) or {}
        device_id = data.get("device_id")
        device = runtime.store.devices.get(device_id) if runtime else None
        return (
            definition.get("name", data["definition_id"]),
            device.name if device else device_id or "",
            definition,
        )

    @callback
    def describe(event: Event) -> dict[str, str]:
        data = event.data
        call, phone, definition = names(data)
        event_type = event.event_type
        if event_type == EVENT_CALL_ANSWERED:
            name = data.get("answered_by_name")
            message = (
                f"answered by {name} on {phone}" if name else f"answered on {phone}"
            )
        elif event_type == EVENT_CALL_FEEDBACK:
            message = f"{data['feedback']} by {data['name']} on {phone}"
        elif event_type == EVENT_CALL_ENDED:
            message = f"ended ({data.get('final_state')})"
        elif event_type == EVENT_ACTION_EXECUTED:
            action = next(
                (
                    a
                    for a in definition.get("actions", [])
                    if a["id"] == data.get("action_id")
                ),
                {},
            )
            label = action.get("label") or data.get("action_id")
            message = f"button {label} pressed on {phone}"
        elif event_type == EVENT_CALL_TIMING:
            total = data.get("total_ms")
            message = (
                f"rang on {phone} {total} ms after the trigger"
                if total is not None
                else f"latency report of {phone}"
            )
        else:
            message = MESSAGES[event_type]
        return {LOGBOOK_ENTRY_NAME: call, LOGBOOK_ENTRY_MESSAGE: message}

    for event_type in (
        EVENT_CALL_STARTED,
        EVENT_CALL_ANSWERED,
        EVENT_CALL_DECLINED,
        EVENT_CALL_MISSED,
        EVENT_CALL_ENDED,
        EVENT_CALL_FEEDBACK,
        EVENT_ACTION_EXECUTED,
        EVENT_CALL_TIMING,
    ):
        async_describe_event(DOMAIN, event_type, describe)
