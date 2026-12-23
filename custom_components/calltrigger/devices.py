"""Paired devices: registration, target resolution and config sync."""

from __future__ import annotations

import asyncio
import logging
from typing import Any

from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import instance_id
from homeassistant.helpers.debounce import Debouncer
from homeassistant.util import dt as dt_util

from .const import CONFIG_PUSH_DELAY, PUSH_CONFIG_UPDATED
from .models import CallDefinition, Device, TargetsConfig
from .relay import RelayClient
from .store import CallTriggerStore

_LOGGER = logging.getLogger(__name__)


class DeviceManager:
    """Manage the phones paired with this instance."""

    def __init__(
        self, hass: HomeAssistant, store: CallTriggerStore, relay: RelayClient
    ) -> None:
        """Initialize the manager."""
        self._hass = hass
        self._store = store
        self._relay = relay
        relay.on_device_gone = self._async_forget_push
        # Several quick edits in the panel produce a single push.
        self._config_debouncer = Debouncer(
            hass,
            _LOGGER,
            cooldown=CONFIG_PUSH_DELAY,
            immediate=False,
            function=self._async_push_config_updated,
        )

    @property
    def devices(self) -> dict[str, Device]:
        """Return every device, revoked ones included."""
        return self._store.devices

    def has_access(self, device: Device) -> bool:
        """Whether a device may still use this Home Assistant.

        Its access also ends outside the panel: its token deleted from the
        user profile, its user disabled or deleted.
        """
        if device.revoked:
            return False
        token = self._hass.auth.async_get_refresh_token(device.refresh_token_id)
        return token is not None and token.user.is_active

    def get_active(self, device_id: str) -> Device | None:
        """Return a device if it exists and still has access."""
        device = self._store.devices.get(device_id)
        return device if device and self.has_access(device) else None

    def _active(self) -> list[Device]:
        """Every device that still has access."""
        return [d for d in self._store.devices.values() if self.has_access(d)]

    @callback
    def async_register(
        self,
        *,
        device_id: str,
        user_id: str,
        name: str,
        platform: str,
        app_version: str,
        relay_token: str,
        encryption_key: str,
        refresh_token_id: str,
        plan: str,
        hardware: dict[str, Any] | None,
    ) -> Device:
        """Create or update a device on behalf of ``user_id``.

        The caller must have already checked that ``device_id`` is free or
        belongs to ``user_id`` and is not revoked, and that the pairing token
        is not used by another device.
        Only a new device counts as a configuration change.
        """
        now = dt_util.utcnow().isoformat()
        previous = self._store.devices.get(device_id)
        if previous and previous.refresh_token_id != refresh_token_id:
            # The phone has been paired again: its old token is useless.
            self._async_remove_token(previous.refresh_token_id)
        device = Device(
            id=device_id,
            user_id=user_id,
            # Keep the name chosen in the panel after the first registration.
            name=previous.name if previous else name,
            platform=platform,
            app_version=app_version,
            relay_token=relay_token,
            encryption_key=encryption_key,
            refresh_token_id=refresh_token_id,
            plan=plan,
            hardware=hardware,
            registered_at=previous.registered_at if previous else now,
            last_seen=now,
        )
        if previous is None:
            # A new device changes the targets: bump the config version,
            # reload the triggers and tell every device.
            self._store.async_set_device(device)
        else:
            # The app registers again at every start. A known device keeps its
            # user, so the targets do not change: save it without touching the
            # configuration (no config version bump, no trigger reload, no push).
            self._store.async_touch_device(device)
        return device

    @callback
    def async_touch(self, device: Device) -> None:
        """Record that a device has just been seen."""
        device.last_seen = dt_util.utcnow().isoformat()
        self._store.async_touch_device(device)

    @callback
    def _async_forget_push(self, device: Device) -> None:
        """Stop pushing to a phone the relay forgot; it registers again with a
        new relay token at the next start of the app.
        """
        if stored := self._store.devices.get(device.id):
            stored.relay_token = ""
            self._store.async_touch_device(stored)

    @callback
    def async_rename(self, device_id: str, name: str) -> None:
        """Rename a device."""
        device = self._store.devices[device_id]
        device.name = name
        self._store.async_touch_device(device)

    @callback
    def async_revoke(self, device_id: str) -> None:
        """Revoke a device: its token is deleted, so the phone loses every access
        to Home Assistant; the device stays listed until it is deleted.
        """
        device = self._store.devices[device_id]
        device.revoked = True
        self._async_remove_token(device.refresh_token_id)
        self._store.async_set_device(device)

    @callback
    def async_delete(self, device_id: str) -> None:
        """Delete a device and its token: the phone must be paired again."""
        if device := self._store.devices.get(device_id):
            self._async_remove_token(device.refresh_token_id)
        self._store.async_delete_device(device_id)

    async def async_forget_all(self) -> None:
        """Delete every pairing token and free the places of the phones at the
        relay (integration removed): no phone keeps an access.
        """
        devices = list(self._store.devices.values())
        tokens = self._store.pairing_tokens | {d.refresh_token_id for d in devices}
        for token_id in tokens:
            self._async_remove_token(token_id)
        home_id = await instance_id.async_get(self._hass)
        await asyncio.gather(
            *(self._relay.async_release_slot(device, home_id) for device in devices)
        )

    @callback
    def _async_remove_token(self, token_id: str) -> None:
        """Delete a pairing token (it closes the connections made with it)."""
        if refresh_token := self._hass.auth.async_get_refresh_token(token_id):
            self._hass.auth.async_remove_refresh_token(refresh_token)
        self._store.async_discard_pairing_token(token_id)

    def resolve_targets(self, targets: TargetsConfig | None) -> list[Device]:
        """Return the active devices selected by ``targets``.

        ``all`` selects every active device; otherwise only the listed devices
        and the devices of the listed users ring.
        """
        if not targets:
            return []
        devices = self._active()
        if targets.get("all"):
            return devices
        device_ids = set(targets.get("device_ids", []))
        user_ids = set(targets.get("user_ids", []))
        return [d for d in devices if d.id in device_ids or d.user_id in user_ids]

    def definitions_for(self, device: Device) -> list[CallDefinition]:
        """Return the definitions that may ring on ``device``."""
        result = []
        for definition in self._store.definitions.values():
            if not definition.get("enabled", True):
                continue
            ring = definition.get("ring", {})
            escalation = ring.get("escalation") or {}
            reachable = self.resolve_targets(definition.get("targets")) + (
                self.resolve_targets(escalation.get("targets")) if escalation else []
            )
            if device in reachable:
                result.append(definition)
        return result

    @callback
    def async_schedule_config_push(self) -> None:
        """Notify every device that the configuration changed (debounced)."""
        self._config_debouncer.async_schedule_call()

    async def _async_push_config_updated(self) -> None:
        await self._relay.async_push_many(
            self._active(),
            PUSH_CONFIG_UPDATED,
            {"config_version": self._store.config_version},
            high_priority=False,
        )

    @callback
    def async_shutdown(self) -> None:
        """Cancel the pending config push."""
        self._config_debouncer.async_cancel()
