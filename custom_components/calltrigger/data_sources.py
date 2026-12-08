"""Data collected when a call starts.

Supported source kinds:
- ``snapshot``: still image of ``entity_id`` (a camera), taken after the push
  so that a slow camera never delays the ring; the phones receive it as a
  call update. The image stays in memory and is served to the app by the
  authenticated image view;
- ``template``: Jinja ``template`` rendered with the call variables and
  ``trigger`` (as in an automation);
- ``active_entities``: the ``entity_ids`` currently in ``state`` (e.g. the
  alarm zones that are open).

Every source writes its result in ``call.data[source_id]``; a failing source
writes ``None`` and does not stop the call. A snapshot not taken yet has no
key at all.
"""

from __future__ import annotations

import asyncio
import logging
from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError, TemplateError
from homeassistant.helpers.template import Template

from .const import IMAGE_URL
from .models import Call

_LOGGER = logging.getLogger(__name__)


def image_url(call_id: str, source_id: str) -> str:
    """Return the URL of a snapshot taken for a call."""
    return IMAGE_URL.format(call_id=call_id, source_id=source_id)


async def _snapshot(hass: HomeAssistant, call: Call, source: dict[str, Any]) -> Any:
    # Imported here: the camera integration (and its requirements) is only
    # loaded on installations that have cameras.
    from homeassistant.components.camera import async_get_image  # noqa: PLC0415

    entity_id = call.overrides.get("camera_entity", source["entity_id"])
    try:
        image = await async_get_image(hass, entity_id)
    except HomeAssistantError as err:
        _LOGGER.warning("Snapshot of %s failed: %s", entity_id, err)
        return None
    call.images[source["id"]] = (image.content_type, image.content)
    return {"url": image_url(call.id, source["id"])}


def _template(hass: HomeAssistant, call: Call, source: dict[str, Any]) -> Any:
    try:
        return Template(source["template"], hass).async_render(
            call.template_variables, parse_result=False
        )
    except TemplateError as err:
        _LOGGER.warning("Template %s failed: %s", source["id"], err)
        return None


def _active_entities(hass: HomeAssistant, source: dict[str, Any]) -> Any:
    active = []
    for entity_id in source["entity_ids"]:
        state = hass.states.get(entity_id)
        if state is not None and state.state == source.get("state", "on"):
            active.append(
                {"entity_id": entity_id, "name": state.name, "state": state.state}
            )
    return active


def has_snapshots(sources: list[dict[str, Any]]) -> bool:
    """Return True if some source is a snapshot."""
    return any(source["kind"] == "snapshot" for source in sources)


def collect_now(hass: HomeAssistant, call: Call, sources: list[dict[str, Any]]) -> None:
    """Fill ``call.data`` with the sources that need no waiting."""
    for source in sources:
        if source["kind"] == "template":
            call.data[source["id"]] = _template(hass, call, source)
        elif source["kind"] == "active_entities":
            call.data[source["id"]] = _active_entities(hass, source)


async def async_collect_snapshots(
    hass: HomeAssistant, call: Call, sources: list[dict[str, Any]]
) -> None:
    """Take the snapshots, in parallel, and add them to ``call.data``."""
    snapshots = [s for s in sources if s["kind"] == "snapshot"]
    results = await asyncio.gather(*(_snapshot(hass, call, s) for s in snapshots))
    call.data.update(zip((s["id"] for s in snapshots), results, strict=True))
