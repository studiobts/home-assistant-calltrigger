"""Triggers and conditions of the call definitions.

They use the Home Assistant automation formats (edited in the panel with the
native trigger and condition editors) and run through the Home Assistant
trigger and condition helpers, exactly like an automation would.
"""

from __future__ import annotations

import asyncio
from collections.abc import Callable
import logging
from typing import Any

import voluptuous as vol

from homeassistant.core import CALLBACK_TYPE, Context, HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import condition, config_validation as cv, trigger

from .const import DOMAIN
from .models import CallDefinition
from .timing import now_ms

_LOGGER = logging.getLogger(__name__)

# Called with the definition id, a description of what fired, the ``trigger``
# variable of Home Assistant (as in an automation) and when it fired (ms).
FireCallback = Callable[[str, dict[str, Any], dict[str, Any], float], None]


async def async_validate_triggers(
    hass: HomeAssistant, triggers: list[dict[str, Any]]
) -> list[dict[str, Any]]:
    """Validate triggers as the automation editor produces them."""
    return await trigger.async_validate_trigger_config(
        hass, cv.TRIGGER_SCHEMA(triggers)
    )


async def async_validate_conditions(
    hass: HomeAssistant, conditions: list[dict[str, Any]]
) -> list[dict[str, Any]]:
    """Validate conditions as the automation editor produces them."""
    return await condition.async_validate_conditions_config(
        hass, cv.CONDITIONS_SCHEMA(conditions)
    )


class TriggerManager:
    """Listen to the triggers of every enabled call definition."""

    def __init__(self, hass: HomeAssistant, on_fire: FireCallback) -> None:
        """Initialize the manager."""
        self._hass = hass
        self._on_fire = on_fire
        self._unsubs: list[CALLBACK_TYPE] = []
        # Definitions whose triggers could not start, with the error (diagnostics).
        self.failed: dict[str, str] = {}
        # Updates run one at a time: two interleaved updates would both keep
        # their listeners, and every trigger would start two calls.
        self._lock = asyncio.Lock()

    async def async_update(self, definitions: list[CallDefinition]) -> None:
        """Replace all listeners with the ones of ``definitions``."""
        async with self._lock:
            self.async_stop()
            self.failed = {}
            for definition in definitions:
                if not (definition.get("enabled", True) and definition.get("triggers")):
                    continue
                if unsub := await self._async_listen(definition):
                    self._unsubs.append(unsub)

    @property
    def listening(self) -> int:
        """Number of definitions whose triggers are listened to."""
        return len(self._unsubs)

    @callback
    def async_stop(self) -> None:
        """Remove all listeners."""
        while self._unsubs:
            self._unsubs.pop()()

    async def _async_listen(self, definition: CallDefinition) -> CALLBACK_TYPE | None:
        definition_id = definition["id"]
        name = f"{DOMAIN} {definition_id}"
        try:
            triggers = await async_validate_triggers(self._hass, definition["triggers"])
            conditions = await async_validate_conditions(
                self._hass, definition.get("conditions", [])
            )
            check = await condition.async_conditions_from_config(
                self._hass, conditions, _LOGGER, name
            )
        except (vol.Invalid, HomeAssistantError) as err:
            # Saved definitions are validated: this only happens when an
            # integration used by a trigger has been removed.
            _LOGGER.error(
                "Call %s: invalid triggers or conditions: %s", definition_id, err
            )
            self.failed[definition_id] = str(err)
            return None

        @callback
        def on_trigger(
            run_variables: dict[str, Any], context: Context | None = None
        ) -> None:
            # Before the conditions: their time is part of the latency.
            fired_at = now_ms()
            if check(run_variables):
                fired = run_variables.get("trigger", {})
                self._on_fire(
                    definition_id,
                    {
                        "trigger": fired.get("platform"),
                        "description": fired.get("description"),
                    },
                    fired,
                    fired_at,
                )

        # Disabled triggers are skipped by the helper itself.
        return await trigger.async_initialize_triggers(
            self._hass,
            triggers,
            on_trigger,
            DOMAIN,
            name,
            lambda level, msg, **kwargs: _LOGGER.log(
                level, "%s: %s", name, msg, **kwargs
            ),
        )
