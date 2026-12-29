"""Validation of the call definitions saved from the panel.

The panel validates every step of its wizard; this is the same check on the
server side: the shape of the whole definition (``DEFINITION_SCHEMA``, the
same as ``schema/call-definition.schema.json``), then what Home Assistant must
be able to run: triggers, conditions and the scripts of the buttons.
"""

from __future__ import annotations

import copy
from typing import Any

import voluptuous as vol

from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError
import homeassistant.helpers.config_validation as cv

from .models import CallDefinition, is_single_screen
from .screens import SCREENS_SCHEMA, iter_elements
from .triggers import async_validate_conditions, async_validate_triggers


class InvalidDefinition(HomeAssistantError):
    """A call definition cannot be saved."""


_ID = vol.All(str, vol.Length(min=1, max=64))
_IDS = [vol.All(str, vol.Length(max=255))]
_SECONDS = vol.All(vol.Coerce(int), vol.Range(min=5, max=600))

TARGETS_SCHEMA = vol.Schema(
    {
        # Explicit choice: every paired device, or the listed ones.
        vol.Required("all"): bool,
        vol.Optional("device_ids", default=list): _IDS,
        vol.Optional("user_ids", default=list): _IDS,
    }
)

RING_SCHEMA = vol.Schema(
    {
        vol.Optional("timeout", default=30): _SECONDS,
        vol.Optional("cooldown", default=10): vol.All(
            vol.Coerce(int), vol.Range(min=0, max=3600)
        ),
        # Free text of the panel up to 0.16, never used by the app: calls saved
        # with it stay valid and lose it at the next save.
        vol.Remove("ringtone"): object,
        vol.Optional("broadcast", default=False): bool,
        vol.Optional("escalation", default=None): vol.Any(
            None,
            {
                vol.Required("targets"): TARGETS_SCHEMA,
                vol.Optional("timeout"): _SECONDS,
            },
        ),
    }
)

_DATA_SOURCES = {
    "snapshot": {vol.Required("entity_id"): cv.entity_id},
    "template": {vol.Required("template"): vol.All(str, vol.Length(max=10000))},
    "active_entities": {
        vol.Required("entity_ids"): [cv.entity_id],
        vol.Optional("state", default="on"): str,
    },
}


def _data_source(value: Any) -> dict[str, Any]:
    if not isinstance(value, dict) or value.get("kind") not in _DATA_SOURCES:
        raise vol.Invalid(f"unknown data source {value!r}")
    fields = _DATA_SOURCES[value["kind"]]
    return vol.Schema(
        {vol.Required("id"): _ID, vol.Required("kind"): value["kind"], **fields}
    )(value)


ACTION_SCHEMA = vol.Schema(
    {
        vol.Required("id"): _ID,
        vol.Required("kind"): vol.In(
            ["perform", "script", "acknowledge", "hangup", "tel", "url"]
        ),
        vol.Required("label"): vol.All(str, vol.Length(max=100)),
        vol.Optional("perform"): {
            vol.Required("perform_action"): cv.service,
            vol.Optional("target"): dict,
            vol.Optional("data"): dict,
        },
        vol.Optional("script"): cv.entity_id,
        vol.Optional("target"): vol.Any(None, vol.All(str, vol.Length(max=2048))),
        vol.Optional("visible_in"): [vol.In(["ringing", "active"])],
        vol.Optional("require_confirm"): bool,
        vol.Optional("require_biometric"): bool,
        vol.Optional("requires_code"): vol.Any(None, bool),
        vol.Optional("close_call_after"): bool,
        vol.Optional("device_ids"): _IDS,
    }
)

DEFINITION_SCHEMA = vol.Schema(
    {
        vol.Required("id"): cv.slug,
        vol.Required("name"): vol.All(str, vol.Length(min=1, max=100)),
        vol.Optional("enabled", default=True): bool,
        vol.Optional("priority", default="normal"): vol.In(
            ["critical", "high", "normal"]
        ),
        # Validated by Home Assistant below (automation formats).
        vol.Optional("triggers", default=list): [dict],
        vol.Optional("conditions", default=list): [dict],
        vol.Required("targets"): TARGETS_SCHEMA,
        vol.Optional("ring", default=dict): RING_SCHEMA,
        vol.Optional("data_sources", default=list): [_data_source],
        vol.Required("screens"): SCREENS_SCHEMA,
        vol.Optional("actions", default=list): [ACTION_SCHEMA],
        vol.Optional("options", default=dict): {
            vol.Optional("automation_only", default=False): bool,
            # Where the call plays once answered, without a headset. Missing in
            # the calls saved before it existed: the app uses the loudspeaker.
            vol.Optional("audio_output"): vol.In(["speaker", "earpiece"]),
            # No active call screen after an answer. Missing in the calls saved
            # before it existed: two screens.
            vol.Optional("single_screen"): bool,
        },
    }
)


async def async_validate_definition(
    hass: HomeAssistant, definition: dict[str, Any]
) -> CallDefinition:
    """Return the definition completed with its defaults, or raise
    InvalidDefinition if it is malformed or cannot run.
    """
    try:
        definition = DEFINITION_SCHEMA(definition)
    except vol.Invalid as err:
        raise InvalidDefinition(str(err)) from err
    if is_single_screen(definition):
        _fill_active_screen(definition)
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
        if action["kind"] == "perform":
            name = action.get("perform", {}).get("perform_action", "")
            if not hass.services.has_service(*name.split(".", 1)):
                raise InvalidDefinition(
                    f"Action {action['label']}: choose an existing action"
                )
        elif action["kind"] == "script":
            script = action.get("script", "")
            if not script.startswith("script.") or hass.states.get(script) is None:
                raise InvalidDefinition(
                    f"Action {action['label']}: choose an existing script"
                )
    return definition


def _fill_active_screen(definition: CallDefinition) -> None:
    """Send the only screen of a single screen call as the active one too.

    The second screen is redundant: an app that knows ``single_screen`` never
    opens it. It is there only for the app versions released before the option
    (0.3.0 and earlier), which always read ``screens.active`` once the call is
    answered and cannot show a call without it: they show the same screen
    again. When no phone uses those versions any more, this copy can be removed
    and ``screens.active`` left out of these calls.
    """
    definition["screens"]["active"] = copy.deepcopy(definition["screens"]["ringing"])
    # The buttons too: they must work on both copies.
    for action in definition["actions"]:
        action["visible_in"] = ["ringing", "active"]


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
