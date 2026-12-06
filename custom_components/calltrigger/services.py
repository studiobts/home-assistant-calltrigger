"""Services callable from automations and scripts."""

from __future__ import annotations

import voluptuous as vol

from homeassistant.core import HomeAssistant, ServiceCall, callback
from homeassistant.exceptions import ServiceValidationError
import homeassistant.helpers.config_validation as cv

from .const import DOMAIN, SERVICE_CANCEL_CALL, SERVICE_TRIGGER_CALL
from .runtime import CallTriggerData, get_runtime

TRIGGER_CALL_SCHEMA = vol.Schema(
    {
        vol.Required("call_id"): cv.string,
        vol.Optional("variables", default={}): dict,
        vol.Optional("overrides", default={}): vol.Schema(
            {vol.Optional("camera_entity"): cv.entity_id}
        ),
    }
)
CANCEL_CALL_SCHEMA = vol.Schema({vol.Required("call_id"): cv.string})


def _runtime(hass: HomeAssistant) -> CallTriggerData:
    data = get_runtime(hass)
    if data is None:
        raise ServiceValidationError(
            translation_domain=DOMAIN, translation_key="not_loaded"
        )
    return data


def _check_definition(data: CallTriggerData, call_id: str) -> None:
    definition = data.store.definitions.get(call_id)
    if definition is None:
        raise ServiceValidationError(
            translation_domain=DOMAIN,
            translation_key="unknown_call",
            translation_placeholders={"call_id": call_id},
        )
    if not definition.get("enabled", True):
        raise ServiceValidationError(
            translation_domain=DOMAIN,
            translation_key="call_disabled",
            translation_placeholders={"call_id": call_id},
        )


@callback
def async_setup_services(hass: HomeAssistant) -> None:
    """Register the services (once, in async_setup)."""

    async def trigger_call(service_call: ServiceCall) -> None:
        data = _runtime(hass)
        call_id = service_call.data["call_id"]
        _check_definition(data, call_id)
        # Conditions configured in the panel are not checked here: the
        # automation calling the service decides when the call starts.
        await data.calls.async_start(
            call_id,
            service_call.data["variables"],
            service_call.data["overrides"],
            source={"trigger": "service"},
        )

    async def cancel_call(service_call: ServiceCall) -> None:
        data = _runtime(hass)
        await data.calls.async_cancel_definition(service_call.data["call_id"])

    hass.services.async_register(
        DOMAIN, SERVICE_TRIGGER_CALL, trigger_call, schema=TRIGGER_CALL_SCHEMA
    )
    hass.services.async_register(
        DOMAIN, SERVICE_CANCEL_CALL, cancel_call, schema=CANCEL_CALL_SCHEMA
    )
