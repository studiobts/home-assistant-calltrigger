"""Validation of the call definitions saved from the panel.

The panel validates every step of its wizard; this is the same check on the
server side, limited to what Home Assistant must be able to run: triggers,
conditions and action sequences.
"""

from __future__ import annotations

from typing import Any

import voluptuous as vol

from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import config_validation as cv, script

from .models import CallDefinition
from .triggers import async_validate_conditions, async_validate_triggers


class InvalidDefinition(HomeAssistantError):
    """A call definition cannot be saved."""


async def async_validate_sequence(
    hass: HomeAssistant, sequence: list[dict[str, Any]]
) -> list[dict[str, Any]]:
    """Validate an action sequence as the action editor produces it."""
    return await script.async_validate_actions_config(hass, cv.SCRIPT_SCHEMA(sequence))


async def async_validate_definition(
    hass: HomeAssistant, definition: CallDefinition
) -> None:
    """Raise InvalidDefinition if Home Assistant cannot run the definition."""
    try:
        await async_validate_triggers(hass, definition.get("triggers", []))
    except (vol.Invalid, HomeAssistantError) as err:
        raise InvalidDefinition(f"Triggers: {err}") from err
    try:
        await async_validate_conditions(hass, definition.get("conditions", []))
    except (vol.Invalid, HomeAssistantError) as err:
        raise InvalidDefinition(f"Conditions: {err}") from err
    for action in definition.get("actions", []):
        if action["kind"] != "script":
            continue
        try:
            await async_validate_sequence(hass, action.get("sequence", []))
        except (vol.Invalid, HomeAssistantError) as err:
            raise InvalidDefinition(f"Action {action['label']}: {err}") from err
