"""Fixtures for CallTrigger tests."""

from __future__ import annotations

import base64
import os
from typing import Any
from unittest.mock import patch

import pytest
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.calltrigger.const import DOMAIN
from custom_components.calltrigger.security.crypto import encrypt_payload
from homeassistant.core import HomeAssistant
from homeassistant.setup import async_setup_component


@pytest.fixture(autouse=True)
def auto_enable_custom_integrations(enable_custom_integrations: None) -> None:
    """Enable custom integrations in every test."""


@pytest.fixture
def pushes() -> list[dict[str, Any]]:
    """Capture the messages sent to the relay instead of sending them."""
    sent: list[dict[str, Any]] = []

    async def fake_push(self, device, kind, payload, high_priority):
        # Encrypt as the real client does, so a bad stored key fails here.
        encrypt_payload(device.encryption_key, kind, payload)
        sent.append({"device": device.id, "kind": kind, "payload": payload})
        return True

    with patch("custom_components.calltrigger.relay.RelayClient.async_push", fake_push):
        yield sent


@pytest.fixture
async def setup_integration(hass: HomeAssistant, pushes: list) -> MockConfigEntry:
    """Set up CallTrigger with one config entry."""
    await async_setup_component(hass, "http", {})
    entry = MockConfigEntry(domain=DOMAIN, title="CallTrigger")
    entry.add_to_hass(hass)
    await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    return entry


def new_key() -> str:
    """Return a random AES-256 key in base64."""
    return base64.b64encode(os.urandom(32)).decode()


DOORBELL = {
    "id": "front_door",
    "name": "Front door",
    "enabled": True,
    "priority": "high",
    "triggers": [
        {"trigger": "state", "entity_id": "binary_sensor.doorbell", "to": "on"}
    ],
    "conditions": [],
    "targets": {"device_ids": [], "user_ids": []},
    "ring": {"timeout": 30, "cooldown": 0},
    "data_sources": [
        {"id": "title", "kind": "template", "template": "Ring {{ who | default('') }}"}
    ],
    "screens": {
        "ringing": {
            "portrait": {
                "zones": {"top": [{"columns": [{"type": "text", "source": "title"}]}]}
            }
        },
        "active": {
            "portrait": {
                "zones": {
                    "bottom": [
                        {
                            "columns": [
                                {"type": "button", "action_id": "open"},
                                None,
                            ]
                        }
                    ]
                }
            }
        },
    },
    "actions": [
        {
            "id": "open",
            "kind": "script",
            "label": "Open",
            "sequence": [
                {
                    "action": "input_boolean.turn_on",
                    "target": {"entity_id": "input_boolean.door"},
                }
            ],
            "close_call_after": True,
        },
        {
            "id": "disarm",
            "kind": "script",
            "label": "Disarm",
            "requires_code": True,
            "sequence": [
                {
                    "action": "input_text.set_value",
                    "target": {"entity_id": "input_text.code"},
                    "data": {"value": "{{ code }}"},
                }
            ],
        },
        {"id": "call_police", "kind": "tel", "label": "112", "target": "112"},
    ],
}
