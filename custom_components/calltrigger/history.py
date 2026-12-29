"""Call history kept by CallTrigger (optional, Settings > History in the panel).

Without it, the panel shows only the calls since the last restart, kept in
memory by the call manager. The call events are in the Home Assistant logbook
in any case (logbook.py), for as long as the recorder keeps them.

When enabled, every call is saved when it ends (and again when a phone reports
its latency later), without snapshots, in ``.storage/calltrigger.history``.
The oldest calls are dropped beyond the limit chosen in the settings: a number
of calls, or an age in days. Disabling the history deletes the file.
"""

from __future__ import annotations

from collections.abc import Callable
from datetime import timedelta
from typing import Any

from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.event import async_track_time_interval
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .const import HISTORY_STORAGE_KEY, STORAGE_VERSION
from .models import Call, CallDefinition
from .store import CallTriggerStore

# Calls are saved in batches: a burst of calls writes the file once.
SAVE_DELAY = 10
# How often calls older than the age limit are dropped, without new calls.
PRUNE_INTERVAL = timedelta(hours=1)


def call_record(call: Call, definition: CallDefinition) -> dict[str, Any]:
    """What the history keeps of a call (panel, diagnostics, storage).

    The name of the call is copied, so it stays readable after the call is
    renamed or deleted.
    """
    return call.as_dict() | {
        "definition_name": definition.get("name", call.definition_id),
        "declined_by": sorted(call.declined_by),
        "feedback": call.feedback,
        "escalated": call.escalated,
        "timing": call.timing,
    }


class CallHistory:
    """The stored history of the ended calls, oldest first."""

    def __init__(self, hass: HomeAssistant, store: CallTriggerStore) -> None:
        """Initialize the history."""
        self._hass = hass
        self._settings_store = store
        self._store: Store[dict[str, Any]] = Store(
            hass,
            STORAGE_VERSION,
            HISTORY_STORAGE_KEY,
            private=True,
            atomic_writes=True,
        )
        # Records by call id; dicts keep the insertion order (oldest first).
        self._records: dict[str, dict[str, Any]] = {}

    @property
    def enabled(self) -> bool:
        """Whether CallTrigger keeps its own history."""
        return self._settings_store.settings["history"]["enabled"]

    async def async_load(self) -> None:
        """Load the stored calls, or delete the file when disabled."""
        if not self.enabled:
            await self._store.async_remove()
            return
        data = await self._store.async_load() or {}
        self._records = {record["id"]: record for record in data.get("calls", [])}
        self._prune()

    @callback
    def async_start(self) -> Callable[[], None]:
        """Drop the calls past the age limit periodically; return the stop."""

        @callback
        def prune(_now: Any) -> None:
            if self._prune():
                self._schedule_save()

        return async_track_time_interval(self._hass, prune, PRUNE_INTERVAL)

    def records(self) -> list[dict[str, Any]]:
        """The stored calls, newest first."""
        return list(reversed(self._records.values()))

    @callback
    def async_record(self, call: Call, definition: CallDefinition) -> None:
        """Save an ended call (again, when its timing changed: same place)."""
        if not self.enabled:
            return
        self._records[call.id] = call_record(call, definition)
        self._prune()
        self._schedule_save()

    @callback
    def async_settings_changed(self) -> None:
        """Apply the settings: limits, or the deletion of the history."""
        if self.enabled:
            if self._prune():
                self._schedule_save()
        elif self._records:
            self._records.clear()
            self._hass.async_create_task(self._store.async_remove())

    async def async_flush(self) -> None:
        """Write the pending changes now (unload: a new history reads the file)."""
        if self.enabled:
            await self._store.async_save(self._data_to_save())

    async def async_remove(self) -> None:
        """Delete the file (config entry removed)."""
        await self._store.async_remove()

    @callback
    def _prune(self) -> bool:
        """Drop the calls beyond the limit; return whether any was dropped."""
        settings = self._settings_store.settings["history"]
        before = len(self._records)
        if settings["limit"] == "days":
            oldest = (
                dt_util.utcnow() - timedelta(days=settings["max_days"])
            ).isoformat()
            # ISO dates of the same time zone (UTC) sort as text.
            self._records = {
                call_id: record
                for call_id, record in self._records.items()
                if record["started_at"] >= oldest
            }
        else:
            for call_id in list(self._records)[: -settings["max_calls"]]:
                del self._records[call_id]
        return len(self._records) != before

    @callback
    def _schedule_save(self) -> None:
        self._store.async_delay_save(self._data_to_save, SAVE_DELAY)

    @callback
    def _data_to_save(self) -> dict[str, Any]:
        return {"calls": list(self._records.values())}
