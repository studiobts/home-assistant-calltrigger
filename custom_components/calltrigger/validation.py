"""Validation of the call definitions saved from the panel.

The panel validates every step of its wizard; this is the same check on the
server side, limited to what Home Assistant must be able to run: triggers,
conditions, action sequences and the screens the app renders.
"""

from __future__ import annotations

from typing import Any

import voluptuous as vol

from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import config_validation as cv, script

from .models import CallDefinition
from .screens import SCREENS_SCHEMA, iter_elements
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
    """Raise InvalidDefinition if the definition cannot run; complete its screens."""
    try:
        definition["screens"] = SCREENS_SCHEMA(definition.get("screens"))
    except vol.Invalid as err:
        raise InvalidDefinition(f"Screens: {err}") from err
    _validate_references(definition)
    _validate_targets(definition)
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


def _selects_devices(targets: dict | None) -> bool:
    return bool(
        targets
        and (targets.get("all") or targets.get("device_ids") or targets.get("user_ids"))
    )


def _validate_targets(definition: CallDefinition) -> None:
    """A call must ring someone: every device or the listed devices and users."""
    if not _selects_devices(definition.get("targets")):
        raise InvalidDefinition("Targets: choose every device, devices or users")
    escalation = definition.get("ring", {}).get("escalation")
    if escalation and not _selects_devices(escalation.get("targets")):
        raise InvalidDefinition("Escalation: choose every device, devices or users")


def _validate_references(definition: CallDefinition) -> None:
    """Every data source and action used by the screens must exist."""
    sources = {source["id"] for source in definition.get("data_sources", [])}
    actions = {action["id"] for action in definition.get("actions", [])}
    for element in iter_elements(definition["screens"]):
        if (source := element.get("source")) and source not in sources:
            raise InvalidDefinition(f"Screens: unknown data source {source!r}")
        if (action := element.get("action_id")) and action not in actions:
            raise InvalidDefinition(f"Screens: unknown action {action!r}")
