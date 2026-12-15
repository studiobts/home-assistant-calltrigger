"""Diagnostics of CallTrigger (Settings, Devices & services, Download diagnostics).

Everything needed to understand why a phone does not ring or a call does not
start: configuration, phones and their push state, triggers, recent calls.
Secrets (relay tokens, push keys, Home Assistant token ids) are redacted;
snapshots are never included.
"""

from __future__ import annotations

from typing import Any

from homeassistant.components.diagnostics import async_redact_data
from homeassistant.core import HomeAssistant
from homeassistant.helpers.network import NoURLAvailableError, get_url
from homeassistant.loader import async_get_integration

from .const import DOMAIN, HISTORY_SIZE, PROTOCOL_VERSION, RELAY_URL
from .runtime import CallTriggerConfigEntry
from .timing import with_summary

TO_REDACT = {"relay_token", "encryption_key", "refresh_token_id"}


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
                **definition,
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
        "settings": store.settings,
        "pairing_tokens": len(store.pairing_tokens),
        "triggers": {
            "listening": data.triggers.listening,
            "failed": data.triggers.failed,
        },
        "definitions": definitions,
        "devices": async_redact_data(devices, TO_REDACT),
        "calls": [
            record | {"timing": with_summary(record["timing"])}
            for record in data.calls.history()[:HISTORY_SIZE]
        ],
    }
