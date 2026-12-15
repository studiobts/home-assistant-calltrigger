"""Call history kept by CallTrigger (Settings > History) and logbook entries."""

from __future__ import annotations

import copy
from datetime import timedelta
from typing import Any

from pytest_homeassistant_custom_component.common import async_fire_time_changed

from custom_components.calltrigger import logbook
from custom_components.calltrigger.const import (
    DEFAULT_SETTINGS,
    DOMAIN,
    EVENT_ACTION_EXECUTED,
    EVENT_CALL_ANSWERED,
    EVENT_CALL_STARTED,
    EVENT_CALL_TIMING,
    HISTORY_STORAGE_KEY,
)
from homeassistant.core import Event, HomeAssistant

from .conftest import DOORBELL, new_key
from .test_integration import DEVICE_A, _cmd, _register


def _settings(**history: Any) -> dict:
    settings = copy.deepcopy(DEFAULT_SETTINGS)
    settings["history"] |= history
    return settings


async def _call(hass: HomeAssistant) -> None:
    """Start a doorbell call and cancel it."""
    await hass.services.async_call(
        DOMAIN, "trigger_call", {"call_id": "front_door"}, blocking=True
    )
    await hass.services.async_call(
        DOMAIN, "cancel_call", {"call_id": "front_door"}, blocking=True
    )


async def _history(admin) -> list[dict]:
    return (await _cmd(admin, type=f"{DOMAIN}/history"))["result"]


async def test_history_survives_a_reload(
    hass: HomeAssistant, setup_integration, pushes, hass_ws_client, hass_storage
) -> None:
    """Ended calls are stored with the name of the call and read back."""
    admin = await hass_ws_client(hass)
    await _register(admin, DEVICE_A, new_key())
    await _cmd(admin, type=f"{DOMAIN}/definitions/save", definition=DOORBELL)
    await _call(hass)

    await hass.config_entries.async_reload(setup_integration.entry_id)
    await hass.async_block_till_done()
    stored = hass_storage[HISTORY_STORAGE_KEY]["data"]["calls"]
    assert [c["state"] for c in stored] == ["cancelled"]

    # Deleting the call keeps its name in the history.
    await _cmd(admin, type=f"{DOMAIN}/definitions/delete", definition_id="front_door")
    history = await _history(admin)
    assert len(history) == 1
    assert history[0]["definition_name"] == "Front door"
    assert history[0]["state"] == "cancelled"
    assert history[0]["ended_at"]


async def test_limit_by_number_of_calls(
    hass: HomeAssistant, setup_integration, pushes, hass_ws_client
) -> None:
    """Beyond the limit the oldest calls are dropped, also when lowered later."""
    admin = await hass_ws_client(hass)
    await _register(admin, DEVICE_A, new_key())
    await _cmd(admin, type=f"{DOMAIN}/definitions/save", definition=DOORBELL)
    await _cmd(admin, type=f"{DOMAIN}/settings/save", settings=_settings(max_calls=3))
    for _ in range(4):
        await _call(hass)
    history = await _history(admin)
    assert len(history) == 3

    await _cmd(admin, type=f"{DOMAIN}/settings/save", settings=_settings(max_calls=1))
    assert [c["id"] for c in await _history(admin)] == [history[0]["id"]]


async def test_limit_by_age(
    hass: HomeAssistant, setup_integration, pushes, hass_ws_client, freezer
) -> None:
    """With the limit in days, old calls are dropped periodically."""
    admin = await hass_ws_client(hass)
    await _register(admin, DEVICE_A, new_key())
    await _cmd(admin, type=f"{DOMAIN}/definitions/save", definition=DOORBELL)
    await _cmd(
        admin,
        type=f"{DOMAIN}/settings/save",
        settings=_settings(limit="days", max_days=1),
    )
    await _call(hass)
    assert len(await _history(admin)) == 1

    freezer.tick(timedelta(days=1, hours=2))
    async_fire_time_changed(hass)
    await hass.async_block_till_done()
    assert await _history(admin) == []


async def test_disabled_history_is_deleted(
    hass: HomeAssistant, setup_integration, pushes, hass_ws_client, hass_storage
) -> None:
    """Disabling deletes the file; the panel shows the calls kept in memory."""
    admin = await hass_ws_client(hass)
    await _register(admin, DEVICE_A, new_key())
    await _cmd(admin, type=f"{DOMAIN}/definitions/save", definition=DOORBELL)
    await _call(hass)
    await setup_integration.runtime_data.history.async_flush()
    assert HISTORY_STORAGE_KEY in hass_storage

    await _cmd(admin, type=f"{DOMAIN}/settings/save", settings=_settings(enabled=False))
    await hass.async_block_till_done()
    assert HISTORY_STORAGE_KEY not in hass_storage
    assert len(await _history(admin)) == 1  # Still in memory until restart.

    await hass.config_entries.async_reload(setup_integration.entry_id)
    await hass.async_block_till_done()
    assert await _history(admin) == []
    assert HISTORY_STORAGE_KEY not in hass_storage


async def test_logbook_descriptions(
    hass: HomeAssistant, setup_integration, hass_ws_client
) -> None:
    """Call events read as sentences with the current names."""
    admin = await hass_ws_client(hass)
    await _register(admin, DEVICE_A, new_key())
    await _cmd(admin, type=f"{DOMAIN}/definitions/save", definition=DOORBELL)
    describers = {}
    logbook.async_describe_events(
        hass, lambda domain, event_type, fn: describers.setdefault(event_type, fn)
    )

    def describe(event_type: str, **data: Any) -> dict:
        data = {"call_id": "c1", "definition_id": "front_door", **data}
        return describers[event_type](Event(event_type, data))

    phone = setup_integration.runtime_data.store.devices[DEVICE_A].name
    assert describe(EVENT_CALL_STARTED) == {
        "name": "Front door",
        "message": "started ringing",
    }
    assert describe(EVENT_CALL_ANSWERED, device_id=DEVICE_A)["message"] == (
        f"answered on {phone}"
    )
    assert describe(EVENT_CALL_ANSWERED, device_id=DEVICE_A, answered_by_name="Marco")[
        "message"
    ] == (f"answered by Marco on {phone}")
    assert (
        describe(EVENT_ACTION_EXECUTED, device_id=DEVICE_A, action_id="open")["message"]
        == f"button Open pressed on {phone}"
    )
    assert (
        describe(EVENT_CALL_TIMING, device_id=DEVICE_A, total_ms=812)["message"]
        == f"rang on {phone} 812 ms after the trigger"
    )
    # A deleted call shows its id.
    assert describe(EVENT_CALL_STARTED, definition_id="gone")["name"] == "gone"
