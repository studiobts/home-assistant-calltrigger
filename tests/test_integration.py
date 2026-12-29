"""End-to-end tests of CallTrigger on a test Home Assistant instance."""

from __future__ import annotations

import asyncio
import copy
from datetime import timedelta
from unittest.mock import patch

from pytest_homeassistant_custom_component.common import (
    MockConfigEntry,
    async_capture_events,
    async_fire_time_changed,
    async_mock_service,
)

from custom_components.calltrigger.const import (
    DOMAIN,
    EVENT_CALL_ANSWERED,
    EVENT_CALL_MISSED,
    PANEL_URL_PATH,
    RELAY_URL,
)
from custom_components.calltrigger.security.crypto import (
    decrypt_payload,
    encrypt_payload,
)
from homeassistant.components.camera import Image
from homeassistant.components.frontend import DATA_EXTRA_MODULE_URL
from homeassistant.core import HomeAssistant
from homeassistant.setup import async_setup_component
from homeassistant.util import dt as dt_util

from .conftest import DOORBELL, new_key

DEVICE_A = "device-aaaaaaaaaaaaaaaa"
DEVICE_B = "device-bbbbbbbbbbbbbbbb"


async def _register(client, device_id: str, key: str) -> dict:
    await client.send_json_auto_id(
        {
            "type": f"{DOMAIN}/register_device",
            "device_id": device_id,
            "name": device_id,
            "platform": "android",
            "app_version": "0.1.0",
            "relay_token": f"token-{device_id}",
            "encryption_key": key,
            "plan": "free",
        }
    )
    return await client.receive_json()


async def _cmd(client, **msg) -> dict:
    await client.send_json_auto_id(msg)
    return await client.receive_json()


async def test_setup_panel_and_single_entry(
    hass: HomeAssistant, setup_integration
) -> None:
    """The entry loads, the panel is registered for admins, a second entry is refused."""
    assert setup_integration.state.value == "loaded"
    panels = hass.data["frontend_panels"]
    assert panels[PANEL_URL_PATH].require_admin
    # The sidebar icon comes from the icon set loaded at frontend startup.
    assert panels[PANEL_URL_PATH].sidebar_icon == "calltrigger:logo"
    assert any(
        url.startswith("/calltrigger_static/calltrigger-icons.js?v=")
        for url in hass.data[DATA_EXTRA_MODULE_URL].urls
    )

    result = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": "user"}
    )
    assert result["type"] == "abort"
    assert result["reason"] == "single_instance_allowed"

    await hass.config_entries.async_unload(setup_integration.entry_id)
    assert PANEL_URL_PATH not in hass.data["frontend_panels"]


async def test_admin_commands_require_admin(
    hass: HomeAssistant, setup_integration, hass_ws_client, hass_read_only_access_token
) -> None:
    """Non admin users cannot use the panel commands."""
    client = await hass_ws_client(hass, hass_read_only_access_token)
    response = await _cmd(client, type=f"{DOMAIN}/definitions/list")
    assert not response["success"]
    assert response["error"]["code"] == "unauthorized"


async def test_full_call_flow(
    hass: HomeAssistant,
    setup_integration,
    pushes,
    hass_ws_client,
    hass_read_only_access_token,
    hass_admin_user,
) -> None:
    """Trigger, ring two devices, answer on one, run an action, end."""
    assert await async_setup_component(
        hass, "input_boolean", {"input_boolean": {"door": {}}}
    )
    assert await async_setup_component(hass, "input_text", {"input_text": {"code": {}}})
    admin = await hass_ws_client(hass)
    other = await hass_ws_client(hass, hass_read_only_access_token)

    key_a, key_b = new_key(), new_key()
    assert (await _register(admin, DEVICE_A, key_a))["success"]
    assert (await _register(other, DEVICE_B, key_b))["success"]

    # Malformed keys are refused.
    assert not (await _register(admin, "device-cccccccccccccccc", "not-a-key"))[
        "success"
    ]

    # A device id belonging to another user cannot be taken over or used.
    assert not (await _register(other, DEVICE_A, new_key()))["success"]
    response = await _cmd(other, type=f"{DOMAIN}/get_config", device_id=DEVICE_A)
    assert response["error"]["code"] == "unauthorized"

    response = await _cmd(admin, type=f"{DOMAIN}/definitions/save", definition=DOORBELL)
    assert response["success"]

    # The app receives only what it needs to render.
    response = await _cmd(admin, type=f"{DOMAIN}/get_config", device_id=DEVICE_A)
    assert response["result"]["home_name"] == hass.config.location_name
    definition = response["result"]["definitions"][0]
    assert "triggers" not in definition
    assert "script" not in definition["actions"][0]
    assert definition["actions"][1]["requires_code"] is True

    # Debounced config push.
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=5))
    await hass.async_block_till_done()
    assert {p["kind"] for p in pushes} == {"config_updated"}
    pushes.clear()

    answered = async_capture_events(hass, EVENT_CALL_ANSWERED)
    hass.states.async_set("binary_sensor.doorbell", "off")
    hass.states.async_set("binary_sensor.doorbell", "on")
    await hass.async_block_till_done()

    assert sorted(p["device"] for p in pushes) == [DEVICE_A, DEVICE_B]
    payload = pushes[0]["payload"]
    assert payload["texts"] == {"title": "Ring"}
    call_id = payload["call_id"]
    pushes.clear()

    response = await _cmd(
        admin, type=f"{DOMAIN}/answer", device_id=DEVICE_A, call_id=call_id
    )
    assert response["result"]["state"] == "answered"
    assert len(answered) == 1
    assert pushes == [
        {
            "device": DEVICE_B,
            "kind": "call_cancelled",
            "payload": {
                "call_id": call_id,
                "state": "answered",
                "answered_by_name": hass_admin_user.name,
            },
        }
    ]

    # Actions the app handles itself, or unknown ones, are refused.
    response = await _cmd(
        admin,
        type=f"{DOMAIN}/run_action",
        device_id=DEVICE_A,
        call_id=call_id,
        action_id="call_police",
    )
    assert response["error"]["code"] == "call_error"
    response = await _cmd(
        admin,
        type=f"{DOMAIN}/run_action",
        device_id=DEVICE_A,
        call_id=call_id,
        action_id="nope",
    )
    assert response["error"]["code"] == "call_error"

    # The code typed in the app reaches the script as {{ code }}.
    response = await _cmd(
        admin,
        type=f"{DOMAIN}/run_action",
        device_id=DEVICE_A,
        call_id=call_id,
        action_id="disarm",
        code="1234",
    )
    assert response["success"]
    await hass.async_block_till_done()
    assert hass.states.get("input_text.code").state == "1234"

    response = await _cmd(
        admin,
        type=f"{DOMAIN}/run_action",
        device_id=DEVICE_A,
        call_id=call_id,
        action_id="open",
    )
    assert response["success"]
    await hass.async_block_till_done()
    assert hass.states.get("input_boolean.door").state == "on"
    assert response["result"]["state"] == "ended"


async def test_timeout_escalation_and_revoke(
    hass: HomeAssistant, setup_integration, pushes, hass_ws_client, paired_client
) -> None:
    """A call escalates, then is missed; a revoked device loses its token."""
    admin = await hass_ws_client(hass)
    await _register(await paired_client(), DEVICE_A, new_key())
    await _register(await paired_client(), DEVICE_B, new_key())

    definition = copy.deepcopy(DOORBELL)
    definition["targets"] = {"all": False, "device_ids": [DEVICE_A], "user_ids": []}
    definition["ring"]["escalation"] = {
        "targets": {"all": False, "device_ids": [DEVICE_B], "user_ids": []},
        "timeout": 10,
    }
    await _cmd(admin, type=f"{DOMAIN}/definitions/save", definition=definition)
    missed = async_capture_events(hass, EVENT_CALL_MISSED)

    await hass.services.async_call(
        DOMAIN, "trigger_call", {"call_id": "front_door"}, blocking=True
    )
    assert [p["device"] for p in pushes if p["kind"] == "incoming_call"] == [DEVICE_A]

    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=31))
    await hass.async_block_till_done()
    assert [p["device"] for p in pushes if p["kind"] == "incoming_call"] == [
        DEVICE_A,
        DEVICE_B,
    ]
    # Only the escalation push is flagged: Free phones ignore it.
    assert [
        p["payload"].get("escalation") for p in pushes if p["kind"] == "incoming_call"
    ] == [None, True]

    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=45))
    await hass.async_block_till_done()
    assert len(missed) == 1

    token_id = setup_integration.runtime_data.store.devices[DEVICE_A].refresh_token_id
    await _cmd(admin, type=f"{DOMAIN}/devices/revoke", device_id=DEVICE_A)
    assert hass.auth.async_get_refresh_token(token_id) is None
    assert token_id not in setup_integration.runtime_data.store.pairing_tokens
    # Paired again, a revoked device is still refused until it is deleted.
    assert not (await _register(await paired_client(), DEVICE_A, new_key()))["success"]


async def test_snapshot_view_access(
    hass: HomeAssistant,
    setup_integration,
    pushes,
    hass_ws_client,
    hass_client,
    hass_read_only_access_token,
    aiohttp_client,
) -> None:
    """Snapshots are served only to the users of the called devices."""
    camera_id = "camera.doorbell"

    admin = await hass_ws_client(hass)
    await _register(admin, DEVICE_A, new_key())
    definition = copy.deepcopy(DOORBELL)
    definition["targets"] = {"all": False, "device_ids": [DEVICE_A], "user_ids": []}
    definition["data_sources"].append(
        {"id": "snap", "kind": "snapshot", "entity_id": camera_id}
    )
    await _cmd(admin, type=f"{DOMAIN}/definitions/save", definition=definition)

    image = Image(content_type="image/jpeg", content=b"jpeg")
    with patch("homeassistant.components.camera.async_get_image", return_value=image):
        await hass.services.async_call(
            DOMAIN, "trigger_call", {"call_id": "front_door"}, blocking=True
        )
    call_id = pushes[-1]["payload"]["call_id"]
    response = await _cmd(
        admin, type=f"{DOMAIN}/get_call", device_id=DEVICE_A, call_id=call_id
    )
    url = response["result"]["data"]["snap"]["url"]

    owner_client = await hass_client()
    assert (await owner_client.get(url)).status == 200

    other_client = await aiohttp_client(
        hass.http.app,
        headers={"Authorization": f"Bearer {hass_read_only_access_token}"},
    )
    assert (await other_client.get(url)).status == 404


def test_crypto_roundtrip() -> None:
    """Payloads decrypt with the right key and message kind only."""
    key = new_key()
    blob = encrypt_payload(key, "incoming_call", {"call_id": "x"})
    assert decrypt_payload(key, "incoming_call", blob) == {"call_id": "x"}
    try:
        decrypt_payload(key, "config_updated", blob)
    except Exception:  # noqa: BLE001
        pass
    else:
        raise AssertionError("kind not bound to the ciphertext")


async def test_remove_entry_deletes_storage(
    hass: HomeAssistant, setup_integration: MockConfigEntry
) -> None:
    """Removing the entry removes the stored configuration."""
    await hass.config_entries.async_remove(setup_integration.entry_id)
    await hass.async_block_till_done()
    assert DOMAIN not in hass.data.get("storage", {})


async def test_device_without_push(
    hass: HomeAssistant, setup_integration, pushes, hass_ws_client
) -> None:
    """A phone without relay token registers, works, but is never pushed."""
    admin = await hass_ws_client(hass)
    response = await _cmd(
        admin,
        type=f"{DOMAIN}/register_device",
        device_id=DEVICE_A,
        name="no push",
        platform="android",
        app_version="0.1.0",
        encryption_key=new_key(),
        plan="trial",
    )
    assert response["success"]

    devices = await _cmd(admin, type=f"{DOMAIN}/devices/list")
    assert devices["result"][0]["push_ready"] is False
    assert devices["result"][0]["plan"] == "trial"

    await _cmd(admin, type=f"{DOMAIN}/definitions/save", definition=DOORBELL)
    await hass.services.async_call(
        DOMAIN, "trigger_call", {"call_id": "front_door"}, blocking=True
    )
    assert [p for p in pushes if p["kind"] == "incoming_call"] == []
    # The phone can still load the configuration and the call.
    response = await _cmd(admin, type=f"{DOMAIN}/get_config", device_id=DEVICE_A)
    assert response["result"]["definitions"][0]["id"] == "front_door"


async def test_invalid_definition_refused(
    hass: HomeAssistant, setup_integration, hass_ws_client
) -> None:
    """Definitions Home Assistant cannot run are not saved."""
    admin = await hass_ws_client(hass)
    for key, broken in (
        ("triggers", [{"trigger": "not_a_platform"}]),
        ("conditions", [{"condition": "state"}]),
        (
            "actions",
            [{"id": "x", "kind": "script", "label": "X", "script": "script.missing"}],
        ),
    ):
        definition = copy.deepcopy(DOORBELL) | {key: broken}
        response = await _cmd(
            admin, type=f"{DOMAIN}/definitions/save", definition=definition
        )
        assert response["error"]["code"] == "invalid_definition", key
    response = await _cmd(admin, type=f"{DOMAIN}/definitions/list")
    assert response["result"] == []


async def test_conditions_block_the_trigger(
    hass: HomeAssistant, setup_integration, pushes, hass_ws_client
) -> None:
    """A trigger starts the call only when the conditions hold."""
    admin = await hass_ws_client(hass)
    await _register(admin, DEVICE_A, new_key())
    definition = copy.deepcopy(DOORBELL) | {
        "conditions": [
            {"condition": "state", "entity_id": "input_boolean.armed", "state": "on"}
        ]
    }
    await _cmd(admin, type=f"{DOMAIN}/definitions/save", definition=definition)
    await hass.async_block_till_done()

    hass.states.async_set("input_boolean.armed", "off")
    hass.states.async_set("binary_sensor.doorbell", "off")
    hass.states.async_set("binary_sensor.doorbell", "on")
    await hass.async_block_till_done()
    assert [p for p in pushes if p["kind"] == "incoming_call"] == []

    hass.states.async_set("input_boolean.armed", "on")
    hass.states.async_set("binary_sensor.doorbell", "off")
    hass.states.async_set("binary_sensor.doorbell", "on")
    await hass.async_block_till_done()
    assert len([p for p in pushes if p["kind"] == "incoming_call"]) == 1


async def test_broadcast_answer_flags_the_cancel(
    hass: HomeAssistant,
    setup_integration,
    pushes,
    hass_ws_client,
    paired_client,
    hass_admin_user,
) -> None:
    """Answered with broadcast: the others get a flagged cancel (Pro keeps ringing)."""
    admin = await hass_ws_client(hass)
    phone_a, phone_b = await paired_client(), await paired_client()
    await _register(phone_a, DEVICE_A, new_key())
    await _register(phone_b, DEVICE_B, new_key())
    definition = copy.deepcopy(DOORBELL)
    definition["ring"]["broadcast"] = True
    await _cmd(admin, type=f"{DOMAIN}/definitions/save", definition=definition)
    await hass.services.async_call(
        DOMAIN, "trigger_call", {"call_id": "front_door"}, blocking=True
    )
    call_id = next(p for p in pushes if p["kind"] == "incoming_call")["payload"][
        "call_id"
    ]
    pushes.clear()

    await _cmd(phone_a, type=f"{DOMAIN}/answer", device_id=DEVICE_A, call_id=call_id)
    assert pushes == [
        {
            "device": DEVICE_B,
            "kind": "call_cancelled",
            "payload": {
                "call_id": call_id,
                "state": "answered",
                "answered_by_name": hass_admin_user.name,
                "broadcast": True,
            },
        }
    ]
    # Another phone can still join.
    response = await _cmd(
        phone_b, type=f"{DOMAIN}/answer", device_id=DEVICE_B, call_id=call_id
    )
    assert response["success"]


async def test_simultaneous_answers_one_wins(
    hass: HomeAssistant,
    setup_integration,
    pushes,
    hass_ws_client,
    paired_client,
    hass_admin_user,
) -> None:
    """Two phones answering at the same time: one takes the call, both get it,
    with the name of the Home Assistant user who took it.
    """
    admin = await hass_ws_client(hass)
    phone_a, phone_b = await paired_client(), await paired_client()
    await _register(phone_a, DEVICE_A, new_key())
    await _register(phone_b, DEVICE_B, new_key())
    await _cmd(admin, type=f"{DOMAIN}/definitions/save", definition=DOORBELL)
    answered = async_capture_events(hass, EVENT_CALL_ANSWERED)
    await hass.services.async_call(
        DOMAIN, "trigger_call", {"call_id": "front_door"}, blocking=True
    )
    call_id = next(p for p in pushes if p["kind"] == "incoming_call")["payload"][
        "call_id"
    ]
    pushes.clear()

    responses = await asyncio.gather(
        _cmd(phone_a, type=f"{DOMAIN}/answer", device_id=DEVICE_A, call_id=call_id),
        _cmd(phone_b, type=f"{DOMAIN}/answer", device_id=DEVICE_B, call_id=call_id),
    )
    await hass.async_block_till_done()
    assert len(answered) == 1
    winner = answered[0].data["device_id"]
    assert {r["result"]["answered_by"] for r in responses} == {winner}
    assert {r["result"]["answered_by_name"] for r in responses} == {
        hass_admin_user.name
    }
    assert answered[0].data["answered_by_name"] == hass_admin_user.name
    assert [p["device"] for p in pushes if p["kind"] == "call_cancelled"] == [
        DEVICE_B if winner == DEVICE_A else DEVICE_A
    ]


async def test_known_device_registers_again_silently(
    hass: HomeAssistant, setup_integration, pushes, hass_ws_client, paired_client
) -> None:
    """The registration at every app start leaves the configuration alone."""
    admin = await hass_ws_client(hass)
    await _register(admin, DEVICE_A, new_key())
    await _register(await paired_client(), DEVICE_B, new_key())
    await _cmd(admin, type=f"{DOMAIN}/definitions/save", definition=DOORBELL)
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=5))
    await hass.async_block_till_done()
    pushes.clear()
    version = (await _cmd(admin, type=f"{DOMAIN}/get_config", device_id=DEVICE_A))[
        "result"
    ]["config_version"]

    with patch(
        "custom_components.calltrigger.triggers.TriggerManager.async_update"
    ) as update_triggers:
        response = await _register(admin, DEVICE_A, new_key())
        async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=10))
        await hass.async_block_till_done()

    assert response["result"]["config_version"] == version
    update_triggers.assert_not_called()
    assert pushes == []


async def test_get_home_and_delete_releases_the_slot(
    hass: HomeAssistant, setup_integration, pushes, hass_ws_client, paired_client
) -> None:
    """The app learns the home id; deleting a phone frees its place at the relay
    and deletes its token, so it cannot come back without a new pairing.
    """
    admin = await hass_ws_client(hass)
    phone = await paired_client()
    home = (await _cmd(phone, type=f"{DOMAIN}/get_home"))["result"]
    assert home["home_name"] == hass.config.location_name
    assert len(home["home_id"]) == 32

    await _register(phone, DEVICE_A, new_key())
    token_id = setup_integration.runtime_data.store.devices[DEVICE_A].refresh_token_id
    with patch(
        "custom_components.calltrigger.relay.RelayClient.async_release_slot"
    ) as release:
        response = await _cmd(
            admin, type=f"{DOMAIN}/devices/delete", device_id=DEVICE_A
        )
        assert response["success"]
        await hass.async_block_till_done()
    assert release.call_args.args[0].id == DEVICE_A
    assert release.call_args.args[1] == home["home_id"]
    assert hass.auth.async_get_refresh_token(token_id) is None
    assert DEVICE_A not in setup_integration.runtime_data.store.devices


async def test_only_paired_phones_register(
    hass: HomeAssistant,
    setup_integration,
    hass_admin_user,
    hass_ws_client,
    paired_client,
) -> None:
    """A login token that does not come from the pairing cannot register; a
    pairing token serves one device only.
    """
    other_token = await hass.auth.async_create_refresh_token(
        hass_admin_user,
        client_name="CallTrigger: fake",
        token_type="long_lived_access_token",
    )
    login = await hass_ws_client(hass, hass.auth.async_create_access_token(other_token))
    response = await _register(login, DEVICE_A, new_key())
    assert response["error"]["code"] == "not_paired"
    assert (await _cmd(login, type=f"{DOMAIN}/get_home"))["error"][
        "code"
    ] == "not_paired"

    phone = await paired_client()
    assert (await _register(phone, DEVICE_A, new_key()))["success"]
    assert not (await _register(phone, DEVICE_B, new_key()))["success"]
    # Another paired phone of the same user cannot use the device either.
    other_phone = await paired_client()
    response = await _cmd(other_phone, type=f"{DOMAIN}/get_config", device_id=DEVICE_A)
    assert response["error"]["code"] == "unauthorized"


async def test_concurrent_trigger_updates_listen_once(
    hass: HomeAssistant, setup_integration, pushes, hass_ws_client
) -> None:
    """Two quick changes do not leave two listeners: one event, one call."""
    admin = await hass_ws_client(hass)
    await _register(admin, DEVICE_A, new_key())
    store = setup_integration.runtime_data.store
    store.async_set_definition(copy.deepcopy(DOORBELL))
    store.async_set_definition(copy.deepcopy(DOORBELL))
    await hass.async_block_till_done()
    pushes.clear()

    hass.states.async_set("binary_sensor.doorbell", "on")
    await hass.async_block_till_done()
    assert len([p for p in pushes if p["kind"] == "incoming_call"]) == 1


async def test_targets_select_devices(
    hass: HomeAssistant, setup_integration, hass_ws_client
) -> None:
    """A call must ring someone: no target at all is refused."""
    admin = await hass_ws_client(hass)
    definition = copy.deepcopy(DOORBELL)
    definition["targets"] = {"all": False, "device_ids": [], "user_ids": []}
    response = await _cmd(
        admin, type=f"{DOMAIN}/definitions/save", definition=definition
    )
    assert response["error"]["code"] == "invalid_definition"
    # The choice between every device and a list is explicit.
    definition["targets"] = {"device_ids": [DEVICE_A], "user_ids": []}
    response = await _cmd(
        admin, type=f"{DOMAIN}/definitions/save", definition=definition
    )
    assert response["error"]["code"] == "invalid_definition"


async def test_ring_does_not_wait_for_snapshots(
    hass: HomeAssistant, setup_integration, pushes, hass_ws_client
) -> None:
    """The push leaves before a slow camera answers; the snapshot follows as a
    call update.
    """
    admin = await hass_ws_client(hass)
    await _register(admin, DEVICE_A, new_key())
    definition = copy.deepcopy(DOORBELL)
    definition["data_sources"].append(
        {"id": "snap", "kind": "snapshot", "entity_id": "camera.doorbell"}
    )
    await _cmd(admin, type=f"{DOMAIN}/definitions/save", definition=definition)

    camera_ready = asyncio.Event()

    async def slow_image(*args, **kwargs):
        await camera_ready.wait()
        return Image(content_type="image/jpeg", content=b"jpeg")

    with patch("homeassistant.components.camera.async_get_image", slow_image):
        await hass.services.async_call(
            DOMAIN, "trigger_call", {"call_id": "front_door"}, blocking=True
        )
        push = next(p for p in pushes if p["kind"] == "incoming_call")
        call_id = push["payload"]["call_id"]
        assert push["payload"]["texts"] == {"title": "Ring"}

        await admin.send_json_auto_id(
            {
                "type": f"{DOMAIN}/subscribe_call",
                "device_id": DEVICE_A,
                "call_id": call_id,
            }
        )
        assert (await admin.receive_json())["success"]
        first = await admin.receive_json()
        assert "snap" not in first["event"]["data"]

        camera_ready.set()
        await hass.async_block_till_done()
        update = await admin.receive_json()
    assert update["event"]["data"]["snap"]["url"].endswith(f"/{call_id}/snap")


async def test_missing_script_is_reported(
    hass: HomeAssistant, setup_integration, pushes, hass_ws_client
) -> None:
    """A script deleted after the definition was saved fails as a call error."""
    admin = await hass_ws_client(hass)
    await _register(admin, DEVICE_A, new_key())
    await _cmd(admin, type=f"{DOMAIN}/definitions/save", definition=DOORBELL)
    await hass.services.async_call(
        DOMAIN, "trigger_call", {"call_id": "front_door"}, blocking=True
    )
    call_id = next(p for p in pushes if p["kind"] == "incoming_call")["payload"][
        "call_id"
    ]
    hass.states.async_remove("script.open_door")
    response = await _cmd(
        admin,
        type=f"{DOMAIN}/run_action",
        device_id=DEVICE_A,
        call_id=call_id,
        action_id="open",
    )
    assert response["error"]["code"] == "call_error"


async def test_trigger_variable_reaches_templates(
    hass: HomeAssistant, setup_integration, pushes, hass_ws_client
) -> None:
    """Templates see ``trigger`` as in an automation."""
    admin = await hass_ws_client(hass)
    await _register(admin, DEVICE_A, new_key())
    definition = copy.deepcopy(DOORBELL)
    definition["data_sources"][0]["template"] = "By {{ trigger.to_state.state }}"
    await _cmd(admin, type=f"{DOMAIN}/definitions/save", definition=definition)
    await hass.async_block_till_done()

    hass.states.async_set("binary_sensor.doorbell", "on")
    await hass.async_block_till_done()
    push = next(p for p in pushes if p["kind"] == "incoming_call")
    assert push["payload"]["texts"] == {"title": "By on"}


async def test_malformed_definitions_refused(
    hass: HomeAssistant, setup_integration, hass_ws_client
) -> None:
    """The whole shape is checked, not only what Home Assistant runs."""
    admin = await hass_ws_client(hass)
    for change in (
        {"data_sources": [{"id": "x", "kind": "camera"}]},
        {"data_sources": [{"id": "x", "kind": "snapshot"}]},
        {"ring": {"timeout": "soon"}},
        {"actions": [{"id": "x", "kind": "fly", "label": "X"}]},
        {"priority": "urgent"},
        {"unexpected": True},
    ):
        definition = copy.deepcopy(DOORBELL) | change
        response = await _cmd(
            admin, type=f"{DOMAIN}/definitions/save", definition=definition
        )
        assert response["error"]["code"] == "invalid_definition", change


async def test_ringtone_of_older_versions_dropped(
    hass: HomeAssistant, setup_integration, hass_ws_client
) -> None:
    """A call saved when the panel had a ringtone can still be saved."""
    client = await hass_ws_client(hass)
    await _register(client, DEVICE_A, new_key())
    store = setup_integration.runtime_data.store
    old = copy.deepcopy(DOORBELL)
    old["ring"]["ringtone"] = "Radio Wave"
    store.async_set_definition(old)

    config = await _cmd(client, type=f"{DOMAIN}/get_config", device_id=DEVICE_A)
    assert "ringtone" not in config["result"]["definitions"][0]["ring"]

    response = await _cmd(client, type=f"{DOMAIN}/definitions/save", definition=old)
    assert response["success"]
    ring = store.definitions["front_door"]["ring"]
    assert "ringtone" not in ring
    assert ring["timeout"] == 30


async def test_audio_output_reaches_the_phones(
    hass: HomeAssistant, setup_integration, hass_ws_client
) -> None:
    """Sent as saved; calls saved without it stay as they are."""
    client = await hass_ws_client(hass)
    await _register(client, DEVICE_A, new_key())
    for options in ({"audio_output": "earpiece"}, {}):
        definition = copy.deepcopy(DOORBELL) | {"options": options}
        response = await _cmd(
            client, type=f"{DOMAIN}/definitions/save", definition=definition
        )
        assert response["success"], response
        config = await _cmd(client, type=f"{DOMAIN}/get_config", device_id=DEVICE_A)
        sent = config["result"]["definitions"][0]["options"]
        assert sent == {"automation_only": False} | options

    definition["options"] = {"audio_output": "watch"}
    response = await _cmd(
        client, type=f"{DOMAIN}/definitions/save", definition=definition
    )
    assert response["error"]["code"] == "invalid_definition"


async def test_unload_cancels_calls_and_saves(
    hass: HomeAssistant, setup_integration, pushes, hass_ws_client, hass_storage
) -> None:
    """Unloading stops the ringing phones and writes the pending changes."""
    admin = await hass_ws_client(hass)
    await _register(admin, DEVICE_A, new_key())
    await _cmd(admin, type=f"{DOMAIN}/definitions/save", definition=DOORBELL)
    await hass.services.async_call(
        DOMAIN, "trigger_call", {"call_id": "front_door"}, blocking=True
    )
    pushes.clear()

    await hass.config_entries.async_unload(setup_integration.entry_id)
    assert [(p["kind"], p["payload"]["state"]) for p in pushes] == [
        ("call_cancelled", "cancelled")
    ]
    stored = hass_storage[DOMAIN]["data"]
    assert [d["id"] for d in stored["definitions"]] == ["front_door"]


async def test_device_gone_at_the_relay_stops_pushes(
    hass: HomeAssistant, hass_ws_client, aioclient_mock
) -> None:
    """A 410 of the relay forgets the relay token of the phone."""
    await async_setup_component(hass, "http", {})
    entry = MockConfigEntry(domain=DOMAIN, title="CallTrigger")
    entry.add_to_hass(hass)
    await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    data = entry.runtime_data
    data.devices.async_register(
        device_id=DEVICE_A,
        user_id="user",
        name="Phone",
        platform="android",
        app_version="1",
        relay_token="token",
        encryption_key=new_key(),
        refresh_token_id="refresh",
        plan="free",
        hardware=None,
    )
    aioclient_mock.post(f"{RELAY_URL}/push", status=410)

    device = data.devices.devices[DEVICE_A]
    assert not await data.relay.async_push(device, "config_updated", {}, False)
    assert data.devices.devices[DEVICE_A].relay_token == ""
    assert data.relay.last_push[DEVICE_A]["result"] == "http_410"


async def test_cancel_while_snapshots_are_taken(
    hass: HomeAssistant, setup_integration, pushes, hass_ws_client
) -> None:
    """A call cancelled before its snapshots arrive stays cancelled."""
    admin = await hass_ws_client(hass)
    await _register(admin, DEVICE_A, new_key())
    definition = copy.deepcopy(DOORBELL)
    definition["data_sources"].append(
        {"id": "snap", "kind": "snapshot", "entity_id": "camera.doorbell"}
    )
    await _cmd(admin, type=f"{DOMAIN}/definitions/save", definition=definition)
    camera_ready = asyncio.Event()

    async def slow_image(*args, **kwargs):
        await camera_ready.wait()
        return Image(content_type="image/jpeg", content=b"jpeg")

    with patch("homeassistant.components.camera.async_get_image", slow_image):
        await hass.services.async_call(
            DOMAIN, "trigger_call", {"call_id": "front_door"}, blocking=True
        )
        await hass.services.async_call(
            DOMAIN, "cancel_call", {"call_id": "front_door"}, blocking=True
        )
        camera_ready.set()
        await hass.async_block_till_done()

    assert [p["kind"] for p in pushes if p["kind"] != "config_updated"] == [
        "incoming_call",
        "call_cancelled",
    ]
    call = next(iter(setup_integration.runtime_data.calls.calls.values()))
    assert call.state == "cancelled"


async def test_deleting_a_definition_stops_its_calls(
    hass: HomeAssistant, setup_integration, pushes, hass_ws_client
) -> None:
    """A deleted call stops ringing; an ended call keeps no listener."""
    admin = await hass_ws_client(hass)
    await _register(admin, DEVICE_A, new_key())
    await _cmd(admin, type=f"{DOMAIN}/definitions/save", definition=DOORBELL)
    await hass.services.async_call(
        DOMAIN, "trigger_call", {"call_id": "front_door"}, blocking=True
    )
    pushes.clear()

    await _cmd(admin, type=f"{DOMAIN}/definitions/delete", definition_id="front_door")
    assert [(p["kind"], p["payload"].get("state")) for p in pushes][:1] == [
        ("call_cancelled", "cancelled")
    ]
    calls = setup_integration.runtime_data.calls
    call = next(iter(calls.calls.values()))
    assert call.state == "cancelled"

    calls.async_listen(call.id, lambda updated: None)
    assert call.id not in calls._listeners


async def test_perform_action(
    hass: HomeAssistant, setup_integration, pushes, hass_ws_client, hass_admin_user
) -> None:
    """A button of kind perform runs its Home Assistant action, with the code."""
    calls = async_mock_service(hass, "test", "light_on")
    admin = await hass_ws_client(hass)
    await _register(admin, DEVICE_A, new_key())
    response = await _cmd(admin, type=f"{DOMAIN}/definitions/save", definition=DOORBELL)
    assert response["success"]

    # The app never receives the action itself.
    response = await _cmd(admin, type=f"{DOMAIN}/get_config", device_id=DEVICE_A)
    light = response["result"]["definitions"][0]["actions"][3]
    assert light["kind"] == "perform"
    assert "perform" not in light

    await hass.services.async_call(
        DOMAIN, "trigger_call", {"call_id": "front_door"}, blocking=True
    )
    call_id = next(p for p in pushes if p["kind"] == "incoming_call")["payload"][
        "call_id"
    ]
    response = await _cmd(
        admin,
        type=f"{DOMAIN}/run_action",
        device_id=DEVICE_A,
        call_id=call_id,
        action_id="light",
        code="4321",
    )
    assert response["success"]
    assert len(calls) == 1
    assert calls[0].data == {
        "entity_id": "light.porch",
        "brightness": 200,
        "code": "4321",
    }
    assert calls[0].context.user_id == hass_admin_user.id

    # An action that no longer exists fails as a call error.
    hass.services.async_remove("test", "light_on")
    response = await _cmd(
        admin,
        type=f"{DOMAIN}/run_action",
        device_id=DEVICE_A,
        call_id=call_id,
        action_id="light",
        code="4321",
    )
    assert response["error"]["code"] == "call_error"


async def test_unknown_perform_action_refused(
    hass: HomeAssistant, setup_integration, hass_ws_client
) -> None:
    """A definition whose button action does not exist is not saved."""
    admin = await hass_ws_client(hass)
    definition = copy.deepcopy(DOORBELL)
    definition["actions"][3]["perform"]["perform_action"] = "test.missing"
    response = await _cmd(
        admin, type=f"{DOMAIN}/definitions/save", definition=definition
    )
    assert response["error"]["code"] == "invalid_definition"
