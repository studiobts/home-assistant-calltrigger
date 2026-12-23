"""CallTrigger: turn Home Assistant events into phone calls.

Setup flow:
- ``async_setup`` registers what must exist once per Home Assistant run:
  services, WebSocket commands, HTTP views, the panel static files and
  the icon set loaded by the frontend;
- ``async_setup_entry`` loads the stored configuration, starts the triggers
  and adds the panel to the sidebar;
- ``async_unload_entry`` stops everything started by the entry.
"""

from __future__ import annotations

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
import homeassistant.helpers.config_validation as cv
from homeassistant.helpers.start import async_at_started
from homeassistant.helpers.typing import ConfigType

from .api.http import CallImageView, PairView
from .api.websocket_admin import ADMIN_COMMANDS
from .api.websocket_app import APP_COMMANDS
from .call_manager import CallManager
from .const import DOMAIN
from .devices import DeviceManager
from .history import CallHistory
from .pairing import PairingCodes
from .panel import async_register_frontend, async_register_panel, async_remove_panel
from .relay import RelayClient
from .runtime import CallTriggerConfigEntry, CallTriggerData
from .services import async_setup_services
from .store import CallTriggerStore
from .triggers import TriggerManager

CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Register services, APIs, static files and the icon set."""
    async_setup_services(hass)
    for command in (*ADMIN_COMMANDS, *APP_COMMANDS):
        websocket_api.async_register_command(hass, command)
    hass.http.register_view(CallImageView())
    hass.http.register_view(PairView())
    await async_register_frontend(hass)
    return True


async def async_setup_entry(hass: HomeAssistant, entry: CallTriggerConfigEntry) -> bool:
    """Start CallTrigger."""
    store = CallTriggerStore(hass)
    await store.async_load()
    history = CallHistory(hass, store)
    await history.async_load()

    relay = RelayClient(hass)
    devices = DeviceManager(hass, store, relay)
    calls = CallManager(hass, store, devices, relay, history)

    @callback
    def on_trigger(
        definition_id: str, source: dict, trigger: dict, fired_at: float
    ) -> None:
        entry.async_create_task(
            hass,
            calls.async_start(
                definition_id, source=source, trigger=trigger, triggered_at=fired_at
            ),
            f"{DOMAIN} call {definition_id}",
        )

    triggers = TriggerManager(hass, on_trigger)
    pairing = PairingCodes(hass, store)
    entry.runtime_data = CallTriggerData(
        store, relay, devices, calls, triggers, pairing, history
    )

    @callback
    def update_triggers(_hass: HomeAssistant | None = None) -> None:
        entry.async_create_task(
            hass,
            triggers.async_update(list(store.definitions.values())),
            f"{DOMAIN} triggers",
        )

    @callback
    def on_config_changed() -> None:
        update_triggers()
        devices.async_schedule_config_push()
        history.async_settings_changed()

    # Like automations, start listening once Home Assistant has started: the
    # integrations providing the triggers are then set up.
    entry.async_on_unload(async_at_started(hass, update_triggers))
    entry.async_on_unload(store.async_add_listener(on_config_changed))
    entry.async_on_unload(history.async_start())
    entry.async_on_unload(pairing.async_start())
    entry.async_on_unload(triggers.async_stop)
    entry.async_on_unload(calls.async_shutdown)
    entry.async_on_unload(devices.async_shutdown)

    await async_register_panel(hass)
    return True


async def async_unload_entry(
    hass: HomeAssistant, entry: CallTriggerConfigEntry
) -> bool:
    """Stop CallTrigger. The ``async_on_unload`` callbacks do the rest."""
    data = entry.runtime_data
    await data.calls.async_cancel_all()
    await data.store.async_flush()
    await data.history.async_flush()
    async_remove_panel(hass)
    return True


async def async_remove_entry(
    hass: HomeAssistant, entry: CallTriggerConfigEntry
) -> None:
    """Delete the access of the phones and the stored configuration."""
    store = CallTriggerStore(hass)
    await store.async_load()
    await DeviceManager(hass, store, RelayClient(hass)).async_forget_all()
    await store.async_remove()
    await CallHistory(hass, store).async_remove()
