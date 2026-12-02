"""Runtime objects of the loaded config entry."""

from __future__ import annotations

from dataclasses import dataclass

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant

from .call_manager import CallManager
from .const import DOMAIN
from .devices import DeviceManager
from .pairing import PairingCodes
from .relay import RelayClient
from .store import CallBridgeStore
from .triggers import TriggerManager


@dataclass
class CallBridgeData:
    """Everything the integration needs while it is loaded."""

    store: CallBridgeStore
    relay: RelayClient
    devices: DeviceManager
    calls: CallManager
    triggers: TriggerManager
    pairing: PairingCodes


type CallBridgeConfigEntry = ConfigEntry[CallBridgeData]


def get_runtime(hass: HomeAssistant) -> CallBridgeData | None:
    """Return the runtime data of the loaded entry, if any."""
    entries: list[CallBridgeConfigEntry] = hass.config_entries.async_loaded_entries(
        DOMAIN
    )
    return entries[0].runtime_data if entries else None
