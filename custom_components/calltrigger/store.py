"""Persistent storage of call definitions and paired devices.

Everything configured from the panel lives here (``.storage/calltrigger``),
not in the config entry.
"""

from __future__ import annotations

from collections.abc import Callable
import copy
from typing import Any

from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.storage import Store

from .const import DEFAULT_SETTINGS, STORAGE_KEY, STORAGE_VERSION
from .models import CallDefinition, Device

SAVE_DELAY = 1


class CallTriggerStore:
    """In-memory copy of the stored data, saved with a short delay."""

    def __init__(self, hass: HomeAssistant) -> None:
        """Initialize the store."""
        self._hass = hass
        self._store: Store[dict[str, Any]] = Store(
            hass, STORAGE_VERSION, STORAGE_KEY, private=True, atomic_writes=True
        )
        self.definitions: dict[str, CallDefinition] = {}
        self.devices: dict[str, Device] = {}
        self.settings: dict[str, Any] = copy.deepcopy(DEFAULT_SETTINGS)
        # Phone models starred in the designer (catalog ids), for every admin.
        self.favorites: list[str] = []
        # Refresh tokens created by the pairing (ids): only phones connected
        # with one of them can register.
        self.pairing_tokens: set[str] = set()
        # Incremented on every change of the definitions, so the app knows
        # when its cached screens are outdated.
        self.config_version = 0
        self._listeners: list[Callable[[], None]] = []

    async def async_load(self) -> None:
        """Load data from disk."""
        data = await self._store.async_load() or {}
        self.definitions = {d["id"]: d for d in data.get("definitions", [])}
        self.devices = {d["id"]: Device(**d) for d in data.get("devices", [])}
        self.config_version = data.get("config_version", 0)
        # Sections added to the defaults later get their default values.
        self.settings = self.settings | data.get("settings", {})
        self.favorites = data.get("favorites", [])
        # Tokens deleted from the user profiles meanwhile are forgotten.
        self.pairing_tokens = {
            token_id
            for token_id in data.get("pairing_tokens", [])
            if self._hass.auth.async_get_refresh_token(token_id)
        }

    @callback
    def _schedule_save(self) -> None:
        self._store.async_delay_save(self._data_to_save, SAVE_DELAY)

    @callback
    def _data_to_save(self) -> dict[str, Any]:
        return {
            "config_version": self.config_version,
            "settings": self.settings,
            "favorites": self.favorites,
            "pairing_tokens": sorted(self.pairing_tokens),
            "definitions": list(self.definitions.values()),
            "devices": [device.as_dict() for device in self.devices.values()],
        }

    @callback
    def async_add_listener(self, listener: Callable[[], None]) -> Callable[[], None]:
        """Call ``listener`` whenever the definitions change."""
        self._listeners.append(listener)
        return lambda: self._listeners.remove(listener)

    @callback
    def _definitions_changed(self) -> None:
        self.config_version += 1
        self._schedule_save()
        for listener in list(self._listeners):
            listener()

    # Call definitions -------------------------------------------------------

    @callback
    def async_set_definition(self, definition: CallDefinition) -> None:
        """Create or replace a call definition."""
        self.definitions[definition["id"]] = definition
        self._definitions_changed()

    @callback
    def async_delete_definition(self, definition_id: str) -> None:
        """Delete a call definition."""
        self.definitions.pop(definition_id, None)
        self._definitions_changed()

    # Settings --------------------------------------------------------------

    @callback
    def async_set_settings(self, settings: dict[str, Any]) -> None:
        """Replace the settings; phones receive them with their config."""
        self.settings = settings
        self._definitions_changed()

    @callback
    def async_set_favorites(self, favorites: list[str]) -> None:
        """Replace the designer favourites (they do not concern the phones)."""
        self.favorites = favorites
        self._schedule_save()

    # Pairing tokens --------------------------------------------------------

    @callback
    def async_add_pairing_token(self, token_id: str) -> None:
        """Remember a refresh token created by the pairing."""
        self.pairing_tokens.add(token_id)
        self._schedule_save()

    @callback
    def async_discard_pairing_token(self, token_id: str) -> None:
        """Forget a refresh token created by the pairing."""
        self.pairing_tokens.discard(token_id)
        self._schedule_save()

    # Devices ---------------------------------------------------------------

    @callback
    def async_set_device(self, device: Device) -> None:
        """Create or replace a device.

        Device changes alter what each device receives (targets), so they bump
        the config version too.
        """
        self.devices[device.id] = device
        self._definitions_changed()

    @callback
    def async_touch_device(self, device: Device) -> None:
        """Save a device change that does not affect the configuration."""
        self.devices[device.id] = device
        self._schedule_save()

    @callback
    def async_delete_device(self, device_id: str) -> None:
        """Delete a device."""
        self.devices.pop(device_id, None)
        self._definitions_changed()

    async def async_flush(self) -> None:
        """Write the pending changes now (unload: a new store reads the file)."""
        await self._store.async_save(self._data_to_save())

    async def async_remove(self) -> None:
        """Delete the storage file (used when the config entry is removed)."""
        await self._store.async_remove()
