"""Pairing of a new phone with a QR code."""

from __future__ import annotations

import time
from unittest.mock import patch
from urllib.parse import parse_qs, urlparse

from custom_components.calltrigger.const import DOMAIN, PAIR_URL
from homeassistant.core import HomeAssistant
from homeassistant.core_config import async_process_ha_core_config

from .conftest import new_key
from .test_integration import DEVICE_A, _cmd, _register

EXTERNAL = "https://ha.example.com"


async def _code(hass: HomeAssistant, hass_ws_client, user_id: str, **extra) -> dict:
    client = await hass_ws_client(hass)
    return await _cmd(client, type=f"{DOMAIN}/pairing/create", user_id=user_id, **extra)


async def test_code_exchanged_once_for_a_token(
    hass: HomeAssistant,
    setup_integration,
    hass_ws_client,
    hass_client_no_auth,
    hass_admin_user,
) -> None:
    """The QR link carries the external address and a code; the code gives a token once."""
    await async_process_ha_core_config(hass, {"external_url": EXTERNAL})
    result = (await _code(hass, hass_ws_client, hass_admin_user.id))["result"]
    link = urlparse(result["link"])
    assert (link.scheme, link.netloc) == ("calltrigger", "pair")
    query = parse_qs(link.query)
    assert query["url"] == [EXTERNAL]
    code = query["code"][0]

    http = await hass_client_no_auth()
    response = await http.post(PAIR_URL, json={"code": code, "name": "SM-A566B"})
    assert response.status == 200
    token = (await response.json())["access_token"]
    refresh = hass.auth.async_validate_access_token(token)
    assert refresh is not None
    assert refresh.user.id == hass_admin_user.id
    assert refresh.client_name.startswith("CallTrigger: SM-A566B")

    again = await http.post(PAIR_URL, json={"code": code, "name": "SM-A566B"})
    assert again.status == 401


async def test_expired_and_wrong_codes_refused(
    hass: HomeAssistant,
    setup_integration,
    hass_ws_client,
    hass_client_no_auth,
    hass_admin_user,
) -> None:
    """A code expires; a made-up one never works."""
    await async_process_ha_core_config(hass, {"external_url": EXTERNAL})
    link = (await _code(hass, hass_ws_client, hass_admin_user.id))["result"]["link"]
    code = parse_qs(urlparse(link).query)["code"][0]
    http = await hass_client_no_auth()
    with patch(
        "custom_components.calltrigger.pairing.time.time",
        return_value=time.time() + 601,
    ):
        response = await http.post(PAIR_URL, json={"code": code, "name": "Phone"})
    assert response.status == 401
    response = await http.post(PAIR_URL, json={"code": "x" * 43, "name": "Phone"})
    assert response.status == 401
    response = await http.post(PAIR_URL, json={"name": "Phone"})
    assert response.status == 400


async def test_chosen_user_and_checks(
    hass: HomeAssistant,
    setup_integration,
    hass_ws_client,
    hass_client_no_auth,
    hass_read_only_user,
) -> None:
    """The user must be chosen (no default); an unknown user or no external
    address is refused.
    """
    response = await _code(hass, hass_ws_client, hass_read_only_user.id)
    assert response["error"]["code"] == "no_external_url"

    await async_process_ha_core_config(hass, {"external_url": EXTERNAL})
    client = await hass_ws_client(hass)
    response = await _cmd(client, type=f"{DOMAIN}/pairing/create")
    assert response["error"]["code"] == "invalid_format"
    assert (await _code(hass, hass_ws_client, "missing"))["error"][
        "code"
    ] == "invalid_user"
    link = (await _code(hass, hass_ws_client, hass_read_only_user.id))["result"]["link"]
    code = parse_qs(urlparse(link).query)["code"][0]
    http = await hass_client_no_auth()
    token = (
        await (await http.post(PAIR_URL, json={"code": code, "name": "Phone"})).json()
    )["access_token"]
    assert (
        hass.auth.async_validate_access_token(token).user.id == hass_read_only_user.id
    )


async def test_only_admins_create_codes(
    hass: HomeAssistant, setup_integration, hass_ws_client, hass_read_only_access_token
) -> None:
    """Pairing codes are created by admins only."""
    client = await hass_ws_client(hass, hass_read_only_access_token)
    response = await _cmd(client, type=f"{DOMAIN}/pairing/create", user_id="x")
    assert response["error"]["code"] == "unauthorized"


async def test_panel_told_when_the_phone_has_registered(
    hass: HomeAssistant,
    setup_integration,
    hass_ws_client,
    hass_client_no_auth,
    hass_admin_user,
) -> None:
    """The panel hears of a pairing at registration, once, and after a reconnection."""
    await async_process_ha_core_config(hass, {"external_url": EXTERNAL})
    panel = await hass_ws_client(hass)
    assert (await _cmd(panel, type=f"{DOMAIN}/pairing/subscribe"))["success"]
    assert (await panel.receive_json())["event"] == {"completed": {}}

    code = (await _code(hass, hass_ws_client, hass_admin_user.id))["result"]["code"]
    http = await hass_client_no_auth()
    response = await http.post(PAIR_URL, json={"code": code, "name": "Phone"})
    token = (await response.json())["access_token"]
    pairing = setup_integration.runtime_data.pairing
    # Exchanged, but the phone is not in the list yet.
    assert pairing.async_completed() == {}

    phone = await hass_ws_client(hass, token)
    assert (await _register(phone, DEVICE_A, new_key()))["success"]
    completed = {"completed": {code: DEVICE_A}}
    assert (await panel.receive_json())["event"] == completed

    # The app registers again at every start: the next message of the panel is
    # the answer to its own command, not another event.
    assert (await _register(phone, DEVICE_A, new_key()))["success"]
    assert (await _cmd(panel, type=f"{DOMAIN}/devices/list"))["type"] == "result"

    again = await hass_ws_client(hass)
    await _cmd(again, type=f"{DOMAIN}/pairing/subscribe")
    assert (await again.receive_json())["event"] == completed

    with patch(
        "custom_components.calltrigger.pairing.time.time",
        return_value=time.time() + 601,
    ):
        assert pairing.async_completed() == {}


async def test_phone_paired_again_is_reported(
    hass: HomeAssistant, setup_integration, paired_client
) -> None:
    """A phone already in the list completes its new pairing too."""
    pairing = setup_integration.runtime_data.pairing
    for count in (1, 2):
        phone = await paired_client()
        assert (await _register(phone, DEVICE_A, new_key()))["success"]
        assert list(pairing.async_completed().values()) == [DEVICE_A] * count


async def test_only_admins_follow_pairings(
    hass: HomeAssistant, setup_integration, hass_ws_client, hass_read_only_access_token
) -> None:
    """The pairings are shown to admins only."""
    client = await hass_ws_client(hass, hass_read_only_access_token)
    response = await _cmd(client, type=f"{DOMAIN}/pairing/subscribe")
    assert response["error"]["code"] == "unauthorized"
