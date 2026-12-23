"""Diagnostics of CallTrigger (Settings, Devices & services, Download diagnostics).

Everything needed to understand why a phone does not ring or a call does not
start: configuration, phones and their push state, triggers, recent calls.
The file may end up in a public issue, so what can hold a secret or personal
data is redacted: tokens and keys, the data sent by the buttons (alarm codes),
phone numbers and addresses, texts, templates, call variables, and every field
of the triggers and conditions not known to be harmless (webhook ids, ...).
Snapshots are never included.
"""

from __future__ import annotations

from typing import Any

from homeassistant.components.diagnostics import REDACTED, async_redact_data
from homeassistant.core import HomeAssistant
from homeassistant.helpers.network import NoURLAvailableError, get_url
from homeassistant.loader import async_get_integration

from .const import DOMAIN, HISTORY_SIZE, PROTOCOL_VERSION, RELAY_URL
from .models import CallDefinition
from .runtime import CallTriggerConfigEntry
from .timing import with_summary

TO_REDACT = {"relay_token", "encryption_key", "refresh_token_id"}
# Contents of the screens and of the data sources, address of the WebRTC port.
CONTENT_TO_REDACT = {"text", "template", "url"}
SETTINGS_TO_REDACT = {"host"}

# Fields of the triggers and conditions kept: what they listen to. Any other
# one is redacted, since integrations may add fields holding secrets.
AUTOMATION_NESTED = {"triggers", "conditions", "and", "or", "not"}
AUTOMATION_KEPT = {
    "above",
    "after",
    "alias",
    "at",
    "attribute",
    "before",
    "below",
    "condition",
    "device_id",
    "domain",
    "enabled",
    "entity_id",
    "event",
    "event_type",
    "for",
    "from",
    "id",
    "not_from",
    "not_to",
    "offset",
    "platform",
    "state",
    "target",
    "to",
    "trigger",
    "type",
    "weekday",
    "zone",
}


def _redact_automation(value: Any) -> Any:
    """Redact triggers or conditions, nested ones included."""
    if isinstance(value, list):
        return [_redact_automation(item) for item in value]
    if not isinstance(value, dict):
        return REDACTED  # Template shorthand.
    return {
        key: _redact_automation(item)
        if key in AUTOMATION_NESTED
        else item
        if key in AUTOMATION_KEPT
        else REDACTED
        for key, item in value.items()
    }


def _redact_values(values: dict[str, Any]) -> dict[str, Any]:
    """Keep the names, and which values are missing (failed data sources)."""
    return {k: None if v is None else REDACTED for k, v in values.items()}


def _redact_action(action: dict[str, Any]) -> dict[str, Any]:
    """Redact the phone number or address and the data of a button."""
    action = dict(action)
    if action.get("target"):
        action["target"] = REDACTED
    if perform := action.get("perform"):
        action["perform"] = perform | {"data": _redact_values(perform.get("data", {}))}
    return action


def _redact_definition(definition: CallDefinition) -> dict[str, Any]:
    return {
        **async_redact_data(definition, CONTENT_TO_REDACT),
        "triggers": _redact_automation(definition.get("triggers", [])),
        "conditions": _redact_automation(definition.get("conditions", [])),
        "actions": [_redact_action(a) for a in definition.get("actions", [])],
    }


def _redact_call(record: dict[str, Any]) -> dict[str, Any]:
    return record | {
        "variables": _redact_values(record["variables"]),
        "data": _redact_values(record["data"]),
        "answered_by_name": record["answered_by_name"] and REDACTED,
        "timing": with_summary(record["timing"]),
    }


def _has_url(hass: HomeAssistant, **kwargs: Any) -> bool:
    try:
        get_url(hass, **kwargs)
    except NoURLAvailableError:
        return False
    return True


async def async_get_config_entry_diagnostics(
    hass: HomeAssistant, entry: CallTriggerConfigEntry
) -> dict[str, Any]:
    """Return the diagnostics of the CallTrigger entry."""
    data = entry.runtime_data
    store = data.store
    integration = await async_get_integration(hass, DOMAIN)

    devices = []
    for device in store.devices.values():
        devices.append(
            {
                **device.as_dict(),
                "push_ready": bool(device.relay_token),
                # False when the token was deleted from the user profile: the
                # phone cannot connect until it is paired again.
                "token_valid": hass.auth.async_get_refresh_token(
                    device.refresh_token_id
                )
                is not None,
                "last_push": data.relay.last_push.get(device.id),
                "definitions": [d["id"] for d in data.devices.definitions_for(device)],
            }
        )

    definitions = []
    for definition in store.definitions.values():
        scripts = [
            action["script"]
            for action in definition.get("actions", [])
            if action.get("kind") == "script" and action.get("script")
        ]
        definitions.append(
            {
                **_redact_definition(definition),
                "targets_resolved": [
                    d.id
                    for d in data.devices.resolve_targets(definition.get("targets"))
                ],
                "missing_scripts": [s for s in scripts if hass.states.get(s) is None],
            }
        )

    return {
        "integration": {
            "version": str(integration.version),
            "protocol_version": PROTOCOL_VERSION,
            "relay_url": RELAY_URL,
        },
        "network": {
            # Needed by the pairing QR (external, or local when chosen).
            "external_url": _has_url(hass, allow_internal=False, allow_ip=False),
            "internal_url": _has_url(hass, allow_external=False, allow_cloud=False),
        },
        "config_version": store.config_version,
        "settings": async_redact_data(store.settings, SETTINGS_TO_REDACT),
        "pairing_tokens": len(store.pairing_tokens),
        "triggers": {
            "listening": data.triggers.listening,
            "failed": data.triggers.failed,
        },
        "definitions": definitions,
        "devices": async_redact_data(devices, TO_REDACT),
        "calls": [
            _redact_call(record) for record in data.calls.history()[:HISTORY_SIZE]
        ],
    }
