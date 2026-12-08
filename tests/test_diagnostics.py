"""Tests of the diagnostics."""

from __future__ import annotations

from pytest_homeassistant_custom_component.components.diagnostics import (
    get_diagnostics_for_config_entry,
)

from custom_components.calltrigger.const import DOMAIN
from homeassistant.core import HomeAssistant
from homeassistant.setup import async_setup_component

from .conftest import DOORBELL, new_key
from .test_integration import DEVICE_A, _cmd, _register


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
