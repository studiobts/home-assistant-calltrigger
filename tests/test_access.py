"""Access of the phones: when it ends, no token stays valid and nothing rings."""

from __future__ import annotations

import copy
from datetime import timedelta
from unittest.mock import patch

from pytest_homeassistant_custom_component.common import async_fire_time_changed

from custom_components.calltrigger.const import DOMAIN, PAIR_URL
from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util

from .conftest import DOORBELL, new_key
from .test_integration import DEVICE_A, DEVICE_B, _cmd, _register


def _rung(pushes: list[dict]) -> set[str]:
    return {p["device"] for p in pushes if p["kind"] == "incoming_call"}


async def _trigger(hass: HomeAssistant) -> None:
    await hass.services.async_call(
        DOMAIN, "trigger_call", {"call_id": "front_door"}, blocking=True
    )


async def _advance(hass: HomeAssistant, freezer, delta: timedelta) -> None:
    freezer.tick(delta)
    async_fire_time_changed(hass, dt_util.utcnow())
    await hass.async_block_till_done()


async def _pair(hass: HomeAssistant, entry, hass_client_no_auth, user) -> str:
    code, _ = entry.runtime_data.pairing.async_create(user.id)
    http = await hass_client_no_auth()
    response = await http.post(PAIR_URL, json={"code": code, "name": "Phone"})
    return (await response.json())["access_token"]


async def test_token_of_uncompleted_pairing_is_deleted(
    hass: HomeAssistant,
    setup_integration,
    hass_client_no_auth,
    hass_ws_client,
    hass_read_only_user,
    freezer,
) -> None:
    """A token no phone registers with expires; the one of a phone stays."""
    unused = await _pair(
        hass, setup_integration, hass_client_no_auth, hass_read_only_user
    )
    used = await _pair(
        hass, setup_integration, hass_client_no_auth, hass_read_only_user
    )
    phone = await hass_ws_client(hass, used)
    assert (await _register(phone, DEVICE_B, new_key()))["success"]

    await _advance(hass, freezer, timedelta(minutes=6))
    assert hass.auth.async_validate_access_token(unused)
    unused_id = hass.auth.async_validate_access_token(unused).id

    await _advance(hass, freezer, timedelta(minutes=6))
    assert hass.auth.async_validate_access_token(unused) is None
    assert unused_id not in setup_integration.runtime_data.store.pairing_tokens
    assert hass.auth.async_validate_access_token(used)


async def test_token_of_uncompleted_pairing_is_deleted_after_a_reload(
    hass: HomeAssistant,
    setup_integration,
    hass_client_no_auth,
    hass_read_only_user,
    freezer,
) -> None:
    """The deadline survives a restart of the integration."""
    token = await _pair(
        hass, setup_integration, hass_client_no_auth, hass_read_only_user
    )
    await hass.config_entries.async_unload(setup_integration.entry_id)
    freezer.tick(timedelta(minutes=11))
    assert hass.auth.async_validate_access_token(token)
    await hass.config_entries.async_setup(setup_integration.entry_id)
    await hass.async_block_till_done()
    assert hass.auth.async_validate_access_token(token) is None


async def test_removing_the_integration_deletes_the_tokens(
    hass: HomeAssistant,
    setup_integration,
    hass_client_no_auth,
    hass_ws_client,
    hass_read_only_user,
) -> None:
    """No phone keeps an access, and its place at the relay is freed."""
    token = await _pair(
        hass, setup_integration, hass_client_no_auth, hass_read_only_user
    )
    pending = await _pair(
        hass, setup_integration, hass_client_no_auth, hass_read_only_user
    )
    phone = await hass_ws_client(hass, token)
    await _register(phone, DEVICE_B, new_key())
    with patch(
        "custom_components.calltrigger.relay.RelayClient.async_release_slot"
    ) as release:
        await hass.config_entries.async_remove(setup_integration.entry_id)
        await hass.async_block_till_done()
    assert hass.auth.async_validate_access_token(token) is None
    assert hass.auth.async_validate_access_token(pending) is None
    assert [call.args[0].id for call in release.call_args_list] == [DEVICE_B]


async def test_phone_without_access_does_not_ring(
    hass: HomeAssistant,
    setup_integration,
    pushes,
    hass_ws_client,
    hass_read_only_access_token,
    caplog,
) -> None:
    """A token deleted from the user profile stops the pushes of its phone."""
    admin = await hass_ws_client(hass)
    other = await hass_ws_client(hass, hass_read_only_access_token)
    await _register(admin, DEVICE_A, new_key())
    await _register(other, DEVICE_B, new_key())
    await _cmd(admin, type=f"{DOMAIN}/definitions/save", definition=DOORBELL)
    await _trigger(hass)
    assert _rung(pushes) == {DEVICE_A, DEVICE_B}
    assert "rings no phone" not in caplog.text

    hass.auth.async_remove_refresh_token(
        hass.auth.async_validate_access_token(hass_read_only_access_token)
    )
    pushes.clear()
    await _trigger(hass)
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=5))
    await hass.async_block_till_done()
    assert {p["device"] for p in pushes} == {DEVICE_A}
    devices = (await _cmd(admin, type=f"{DOMAIN}/devices/list"))["result"]
    assert {d["id"]: d["has_access"] for d in devices} == {
        DEVICE_A: True,
        DEVICE_B: False,
    }

    # A call only for that phone starts, but rings nobody: it is logged.
    definition = copy.deepcopy(DOORBELL)
    definition["targets"] = {"all": False, "device_ids": [DEVICE_B]}
    await _cmd(admin, type=f"{DOMAIN}/definitions/save", definition=definition)
    pushes.clear()
    await _trigger(hass)
    assert not _rung(pushes)
    assert "Call front_door rings no phone" in caplog.text


async def test_test_call_never_escalates(
    hass: HomeAssistant,
    setup_integration,
    pushes,
    hass_ws_client,
    hass_read_only_access_token,
) -> None:
    """A test call rings only its device, a real one escalates."""
    admin = await hass_ws_client(hass)
    other = await hass_ws_client(hass, hass_read_only_access_token)
    await _register(admin, DEVICE_A, new_key())
    await _register(other, DEVICE_B, new_key())
    definition = copy.deepcopy(DOORBELL)
    definition["targets"] = {"all": False, "device_ids": [DEVICE_A]}
    definition["ring"]["escalation"] = {
        "targets": {"all": False, "device_ids": [DEVICE_B]}
    }
    await _cmd(admin, type=f"{DOMAIN}/definitions/save", definition=definition)
    result = await _cmd(
        admin,
        type=f"{DOMAIN}/devices/test_call",
        device_id=DEVICE_A,
        definition_id="front_door",
    )
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=31))
    await hass.async_block_till_done()
    assert _rung(pushes) == {DEVICE_A}
    calls = setup_integration.runtime_data.calls.calls
    assert calls[result["result"]["id"]].state == "missed"

    await _trigger(hass)
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=31))
    await hass.async_block_till_done()
    assert _rung(pushes) == {DEVICE_A, DEVICE_B}


async def test_deleting_the_old_device_keeps_the_place_of_a_phone_paired_again(
    hass: HomeAssistant,
    setup_integration,
    hass_ws_client,
    paired_client,
) -> None:
    """The same phone paired again shares its relay token with its old device."""
    admin = await hass_ws_client(hass)
    await _register(await paired_client(), DEVICE_A, new_key())
    await _register(await paired_client(), DEVICE_B, new_key())
    devices = setup_integration.runtime_data.store.devices
    devices[DEVICE_B].relay_token = devices[DEVICE_A].relay_token
    with patch(
        "custom_components.calltrigger.relay.RelayClient.async_release_slot"
    ) as release:
        await _cmd(admin, type=f"{DOMAIN}/devices/delete", device_id=DEVICE_B)
        # The place is freed after the answer, in a background task.
        await hass.async_block_till_done(wait_background_tasks=True)
        assert not release.called
        await _cmd(admin, type=f"{DOMAIN}/devices/delete", device_id=DEVICE_A)
        await hass.async_block_till_done(wait_background_tasks=True)
        assert release.call_count == 1
