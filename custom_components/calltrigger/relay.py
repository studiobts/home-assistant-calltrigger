"""Client of the push relay.

Home Assistant only makes outbound HTTPS requests to the relay; the relay
forwards them to FCM (Android) or APNs (iOS). Every payload is encrypted with
the key of the target device before it leaves Home Assistant.
"""

from __future__ import annotations

import asyncio
from collections.abc import Callable
from http import HTTPStatus
import logging
from typing import Any

import aiohttp

from homeassistant.core import HomeAssistant
from homeassistant.helpers import instance_id
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.util import dt as dt_util

from .const import PROTOCOL_VERSION, RELAY_URL
from .models import Device
from .security.crypto import encrypt_payload
from .timing import now_ms

_LOGGER = logging.getLogger(__name__)

REQUEST_TIMEOUT = aiohttp.ClientTimeout(total=10)


class RelayClient:
    """Send encrypted push messages to paired devices."""

    def __init__(self, hass: HomeAssistant) -> None:
        """Initialize the client."""
        self._hass = hass
        self._session = async_get_clientsession(hass)
        # Called when the relay no longer knows a phone (uninstalled app,
        # push token gone): set by the device manager.
        self.on_device_gone: Callable[[Device], None] = lambda device: None
        # Outcome of the last push of each device, in memory (diagnostics).
        self.last_push: dict[str, dict[str, Any]] = {}

    async def async_push(
        self,
        device: Device,
        kind: str,
        payload: dict[str, Any],
        high_priority: bool,
        trace: dict[str, Any] | None = None,
    ) -> bool:
        """Send one push message. Return True if the relay accepted it.

        ``trace`` (latency tracing) receives when the request left and came
        back, its result and the durations measured by the relay.
        """
        if trace is not None:
            trace["push_sent_at"] = now_ms()
        result = await self._async_send(device, kind, payload, high_priority, trace)
        if trace is not None:
            trace["push_done_at"] = now_ms()
            trace["push_result"] = result
        self.last_push[device.id] = {
            "kind": kind,
            "at": dt_util.utcnow().isoformat(),
            "result": result,
        }
        return result == "ok"

    async def _async_send(
        self,
        device: Device,
        kind: str,
        payload: dict[str, Any],
        high_priority: bool,
        trace: dict[str, Any] | None,
    ) -> str:
        """Send one push message: ``ok``, ``http_<status>`` or ``unreachable``."""
        body = {
            "protocol_version": PROTOCOL_VERSION,
            "relay_token": device.relay_token,
            # Instance id, as for the slots: the relay keeps the time of the
            # last push of each phone in each home (support dashboard).
            "home": await instance_id.async_get(self._hass),
            "kind": kind,
            "priority": "high" if high_priority else "normal",
            "payload": encrypt_payload(device.encryption_key, kind, payload),
        }
        try:
            async with self._session.post(
                f"{RELAY_URL}/push", json=body, timeout=REQUEST_TIMEOUT
            ) as response:
                if response.status == HTTPStatus.GONE:
                    _LOGGER.warning(
                        "Device %s is no longer registered at the relay", device.name
                    )
                    self.on_device_gone(device)
                    return f"http_{response.status}"
                if response.status >= 400:
                    _LOGGER.warning(
                        "Relay rejected %s for device %s: HTTP %s",
                        kind,
                        device.name,
                        response.status,
                    )
                    return f"http_{response.status}"
                if trace is not None:
                    # lookup_ms, fcm_ms, cold_start (see the relay /push).
                    # The push is sent: an unreadable answer only loses them.
                    try:
                        trace["relay"] = await response.json()
                    except (aiohttp.ContentTypeError, ValueError):
                        trace["relay"] = None
        except (aiohttp.ClientError, TimeoutError) as err:
            _LOGGER.warning("Cannot reach the push relay: %s", err)
            return "unreachable"
        return "ok"

    async def async_release_slot(self, device: Device, home_id: str) -> None:
        """Free the place of a deleted phone in this home at the relay.

        The relay counts the phones of each home (see the app's
        docs/free-plan.md); a phone that never registered there has none.
        """
        if not device.relay_token:
            return
        body = {"relay_token": device.relay_token, "home": home_id}
        try:
            async with self._session.post(
                f"{RELAY_URL}/slots/release", json=body, timeout=REQUEST_TIMEOUT
            ) as response:
                if response.status >= 400:
                    _LOGGER.warning(
                        "Relay did not release device %s: HTTP %s",
                        device.name,
                        response.status,
                    )
        except (aiohttp.ClientError, TimeoutError) as err:
            _LOGGER.warning("Cannot reach the push relay: %s", err)

    async def async_push_many(
        self,
        devices: list[Device],
        kind: str,
        payload: dict[str, Any],
        high_priority: bool,
        traces: dict[str, dict[str, Any]] | None = None,
    ) -> None:
        """Send the same message to the devices that have push, in parallel.

        With ``traces`` (latency tracing), each device gets its trace there.
        """
        await asyncio.gather(
            *(
                self.async_push(
                    device,
                    kind,
                    payload,
                    high_priority,
                    None if traces is None else traces.setdefault(device.id, {}),
                )
                for device in devices
                if device.relay_token
            )
        )
