"""Tests of the diagnostics."""

from __future__ import annotations

import copy
import json

from pytest_homeassistant_custom_component.components.diagnostics import (
    get_diagnostics_for_config_entry,
)

from custom_components.calltrigger.const import DOMAIN
from homeassistant.core import HomeAssistant
from homeassistant.setup import async_setup_component

from .conftest import DOORBELL, new_key
from .test_integration import DEVICE_A, _cmd, _register

STATE = {"entity_id": "sun.sun", "state": "above_horizon"}


async def test_diagnostics(
    hass: HomeAssistant, setup_integration, pushes, hass_ws_client, hass_client
) -> None:
    """Diagnostics describe phones, calls and triggers without secrets."""
    assert await async_setup_component(hass, "diagnostics", {})
    admin = await hass_ws_client(hass)
    await _register(admin, DEVICE_A, new_key())
    await _cmd(admin, type=f"{DOMAIN}/definitions/save", definition=DOORBELL)
    await hass.async_block_till_done()
    await hass.services.async_call(
        DOMAIN, "trigger_call", {"call_id": "front_door"}, blocking=True
    )
    hass.states.async_remove("script.disarm")

    diagnostics = await get_diagnostics_for_config_entry(
        hass, hass_client, setup_integration
    )

    device = diagnostics["devices"][0]
    for secret in ("relay_token", "encryption_key", "refresh_token_id"):
        assert device[secret] == "**REDACTED**"
    assert device["push_ready"] is True
    assert device["token_valid"] is True
    assert device["definitions"] == ["front_door"]
    definition = diagnostics["definitions"][0]
    assert definition["targets_resolved"] == [DEVICE_A]
    assert definition["missing_scripts"] == ["script.disarm"]
    assert diagnostics["triggers"] == {"listening": 1, "failed": {}}
    assert diagnostics["calls"][0]["definition_id"] == "front_door"
    assert diagnostics["pairing_tokens"] == 2


async def test_diagnostics_hold_no_user_secrets(
    hass: HomeAssistant, setup_integration, pushes, hass_ws_client, hass_client
) -> None:
    """What the user wrote in the calls may be secret: the file can become public."""
    assert await async_setup_component(hass, "diagnostics", {})
    assert await async_setup_component(hass, "webhook", {})
    admin = await hass_ws_client(hass)
    await _register(admin, DEVICE_A, new_key())
    definition = copy.deepcopy(DOORBELL)
    definition["triggers"].append(
        {"trigger": "webhook", "webhook_id": "SECRET-hook", "local_only": True}
    )
    definition["conditions"] = [
        {"or": ["{{ 'SECRET-cond' != '' }}", {"condition": "state"} | STATE]}
    ]
    definition["actions"][2]["target"] = "+39SECRET-tel"
    definition["actions"][3]["perform"]["data"] = {"code": "SECRET-pin"}
    definition["data_sources"][0]["template"] = "SECRET-template {{ who }}"
    response = await _cmd(
        admin, type=f"{DOMAIN}/definitions/save", definition=definition
    )
    assert response["success"], response
    settings = setup_integration.runtime_data.store.settings
    settings["stream"]["webrtc_port"]["host"] = "SECRET-host"
    await hass.services.async_call(
        DOMAIN,
        "trigger_call",
        {"call_id": "front_door", "variables": {"who": "SECRET-variable"}},
        blocking=True,
    )

    diagnostics = await get_diagnostics_for_config_entry(
        hass, hass_client, setup_integration
    )

    assert "SECRET" not in json.dumps(diagnostics)
    # What explains a problem stays.
    result = diagnostics["definitions"][0]
    assert result["triggers"][0] == DOORBELL["triggers"][0]
    assert result["triggers"][1]["trigger"] == "webhook"
    assert result["conditions"][0]["or"][1] == {"condition": "state"} | STATE
    assert result["actions"][3]["perform"] == {
        "perform_action": "test.light_on",
        "target": {"entity_id": "light.porch"},
        "data": {"code": "**REDACTED**"},
    }
    assert diagnostics["calls"][0]["data"] == {"title": "**REDACTED**"}
    # The configuration itself is untouched.
    stored = setup_integration.runtime_data.store.definitions["front_door"]
    assert stored["actions"][3]["perform"]["data"] == {"code": "SECRET-pin"}
