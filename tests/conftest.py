"""Fixtures for CallTrigger tests."""

from __future__ import annotations

import base64
import os
import time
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


# Round trip of a push to the relay in the tests (ms).
RELAY_MS = 150


@pytest.fixture
def pushes() -> list[dict[str, Any]]:
    """Capture the messages sent to the relay instead of sending them."""
    sent: list[dict[str, Any]] = []

    async def fake_push(self, device, kind, payload, high_priority, trace=None):
        # Encrypt as the real client does, so a bad stored key fails here.
        encrypt_payload(device.encryption_key, kind, payload)
        sent.append({"device": device.id, "kind": kind, "payload": payload})
        if trace is not None:
            # As the real client: times of the request, durations of the relay.
            now = time.time() * 1000
            trace |= {
                "push_sent_at": now,
                "push_done_at": now + RELAY_MS,
                "push_result": "ok",
                "relay": {"lookup_ms": 40, "fcm_ms": 60, "cold_start": False},
            }
        return True

    with patch("custom_components.calltrigger.relay.RelayClient.async_push", fake_push):
        yield sent


@pytest.fixture
async def setup_integration(
    hass: HomeAssistant,
    pushes: list,
    hass_access_token: str,
    hass_read_only_access_token: str,
) -> MockConfigEntry:
    """Set up CallTrigger with one config entry.

    The tokens of the test users count as pairing tokens, so their WebSocket
    clients act as paired phones (``test_pairing`` covers the real pairing).
    """
    await async_setup_component(hass, "http", {})
    await async_setup_component(hass, "script", {"script": SCRIPTS})
    # Action of the "light" button of DOORBELL.
    hass.services.async_register("test", "light_on", lambda call: None)
    entry = MockConfigEntry(domain=DOMAIN, title="CallTrigger")
    entry.add_to_hass(hass)
    await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    for token in (hass_access_token, hass_read_only_access_token):
        refresh_token = hass.auth.async_validate_access_token(token)
        entry.runtime_data.store.pairing_tokens.add(refresh_token.id)
    return entry


@pytest.fixture
def paired_client(hass: HomeAssistant, hass_ws_client, hass_admin_user):
    """Return a factory of WebSocket clients of phones paired with the QR."""

    async def make(user=None):
        pairing = hass.config_entries.async_loaded_entries(DOMAIN)[
            0
        ].runtime_data.pairing
        code, _ = pairing.async_create((user or hass_admin_user).id)
        token = await pairing.async_exchange(code, "Phone")
        return await hass_ws_client(hass, token)

    return make


# Scripts of the buttons of DOORBELL.
SCRIPTS = {
    "open_door": {
        "sequence": [
            {
                "action": "input_boolean.turn_on",
                "target": {"entity_id": "input_boolean.door"},
            }
        ]
    },
    "disarm": {
        "mode": "parallel",
        "sequence": [
            {
                "action": "input_text.set_value",
                "target": {"entity_id": "input_text.code"},
                "data": {"value": "{{ code }}"},
            }
        ],
    },
}


def new_key() -> str:
    """Return a random AES-256 key in base64."""
    return base64.b64encode(os.urandom(32)).decode()


def one_page(portrait: dict, landscape: dict | None = None) -> dict:
    """A screen with one page, its main one."""
    page = {"id": "main", "portrait": portrait} | (
        {"landscape": landscape} if landscape else {}
    )
    return {"main": "main", "pages": [page]}


DOORBELL = {
    "id": "front_door",
    "name": "Front door",
    "enabled": True,
    "priority": "high",
    "triggers": [
        {"trigger": "state", "entity_id": "binary_sensor.doorbell", "to": "on"}
    ],
    "conditions": [],
    "targets": {"all": True, "device_ids": [], "user_ids": []},
    "ring": {"timeout": 30, "cooldown": 0},
    "data_sources": [
        {"id": "title", "kind": "template", "template": "Ring {{ who | default('') }}"}
    ],
    "screens": {
        "ringing": one_page(
            {"zones": {"top": [{"columns": [{"type": "text", "source": "title"}]}]}}
        ),
        "active": one_page(
            {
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
        ),
    },
    "actions": [
        {
            "id": "open",
            "kind": "script",
            "label": "Open",
            "script": "script.open_door",
            "close_call_after": True,
        },
        {
            "id": "disarm",
            "kind": "script",
            "label": "Disarm",
            "requires_code": True,
            "script": "script.disarm",
        },
        {"id": "call_police", "kind": "tel", "label": "112", "target": "112"},
        {
            "id": "light",
            "kind": "perform",
            "label": "Light",
            "requires_code": True,
            "perform": {
                "perform_action": "test.light_on",
                "target": {"entity_id": "light.porch"},
                "data": {"brightness": 200},
            },
        },
    ],
}
