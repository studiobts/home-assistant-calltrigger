"""Screens of a call definition: layouts made of zones, rows and columns.

A definition has two screens (``ringing``, ``active``), each with a portrait
layout and an optional landscape one (``None``: the app arranges the portrait
layout itself). A layout has an optional background and three zones (``top``,
``middle``, ``bottom``) holding rows; a row has 1 to 4 columns, each empty
(``None``) or holding one element.
"""

from __future__ import annotations

from collections.abc import Iterator
from typing import Any

import voluptuous as vol

SCREENS = ("ringing", "active")
ORIENTATIONS = ("portrait", "landscape")
ZONES = ("top", "middle", "bottom")

_ID = vol.All(str, vol.Length(max=64))
_ENTITY = vol.All(str, vol.Length(max=255))
_COLOR = vol.Match(r"^#[0-9a-fA-F]{6}$")
_ALIGN = vol.In(["left", "center", "right"])
_SIZE = vol.In(["s", "m", "l", "xl"])
_RADIUS = vol.All(vol.Coerce(int), vol.Range(min=0, max=48))
_TEXT = vol.All(str, vol.Length(max=1000))

# Fields of each element type, besides ``type``, ``id`` and ``span``.
_ELEMENT_FIELDS: dict[str, dict[Any, Any]] = {
    "stream": {
        vol.Optional("camera_entity"): _ENTITY,
        vol.Optional("muted"): bool,
        vol.Optional("fit"): vol.In(["contain", "cover"]),
        vol.Optional("radius"): _RADIUS,
    },
    "snapshot": {vol.Required("source"): _ID, vol.Optional("radius"): _RADIUS},
    "image": {
        vol.Optional("image_entity"): _ENTITY,
        vol.Optional("url"): vol.All(str, vol.Length(max=2048)),
        vol.Optional("radius"): _RADIUS,
    },
    "text": {
        vol.Exclusive("text", "content"): _TEXT,
        vol.Exclusive("source", "content"): _ID,
        vol.Optional("align"): _ALIGN,
        vol.Optional("size"): _SIZE,
        vol.Optional("weight"): vol.In([400, 500, 700]),
        vol.Optional("color"): _COLOR,
    },
    "tts": {
        vol.Exclusive("text", "content"): _TEXT,
        vol.Exclusive("source", "content"): _ID,
    },
    "entity": {vol.Required("entity_id"): _ENTITY, vol.Optional("show_icon"): bool},
    "entity_list": {
        vol.Exclusive("entity_ids", "content"): [_ENTITY],
        vol.Exclusive("source", "content"): _ID,
    },
    "countdown": {
        vol.Required("seconds"): vol.All(vol.Coerce(int), vol.Range(min=1, max=86400)),
        vol.Optional("align"): _ALIGN,
        vol.Optional("size"): _SIZE,
        vol.Optional("color"): _COLOR,
    },
    "spacer": {
        vol.Optional("size"): vol.All(vol.Coerce(int), vol.Range(min=0, max=400))
    },
    "divider": {
        vol.Optional("color"): _COLOR,
        vol.Optional("opacity"): vol.All(vol.Coerce(int), vol.Range(min=0, max=100)),
        vol.Optional("thickness"): vol.All(vol.Coerce(int), vol.Range(min=1, max=8)),
    },
    "button": {
        vol.Required("action_id"): _ID,
        vol.Optional("icon"): vol.All(str, vol.Length(max=64)),
        vol.Optional("color"): _COLOR,
        vol.Optional("text_color"): _COLOR,
    },
}

_BACKGROUND_FIELDS: dict[str, dict[Any, Any]] = {
    "stream": {vol.Optional("camera_entity"): _ENTITY, vol.Optional("muted"): bool},
    "snapshot": {vol.Required("source"): _ID},
    "image": {
        vol.Optional("image_entity"): _ENTITY,
        vol.Optional("url"): vol.All(str, vol.Length(max=2048)),
    },
}


def _typed(fields: dict[str, dict[Any, Any]], common: dict[Any, Any]):
    """Validate a dict whose fields depend on its ``type``."""
    schemas = {
        kind: vol.Schema({vol.Required("type"): kind, **common, **extra})
        for kind, extra in fields.items()
    }

    def validate(value: Any) -> dict[str, Any]:
        if not isinstance(value, dict):
            raise vol.Invalid("expected a dictionary")
        if (kind := value.get("type")) not in schemas:
            raise vol.Invalid(f"unknown type {kind!r}")
        return schemas[kind](value)

    return validate


ELEMENT = _typed(
    _ELEMENT_FIELDS,
    {
        vol.Optional("id"): _ID,
        vol.Optional("span"): vol.All(vol.Coerce(int), vol.Range(min=1, max=3)),
    },
)
BACKGROUND = _typed(
    _BACKGROUND_FIELDS,
    {vol.Optional("dim"): vol.All(vol.Coerce(int), vol.Range(min=0, max=80))},
)
ROW = vol.Schema(
    {
        vol.Optional("id"): _ID,
        vol.Optional("valign", default="center"): vol.In(["top", "center", "bottom"]),
        vol.Required("columns"): vol.All(
            [vol.Any(None, ELEMENT)], vol.Length(min=1, max=4)
        ),
    }
)
LAYOUT = vol.Schema(
    {
        vol.Optional("background"): vol.Any(None, BACKGROUND),
        vol.Required("zones"): {
            vol.Optional(zone, default=list): [ROW] for zone in ZONES
        },
    }
)
SCREENS_SCHEMA = vol.Schema(
    {
        vol.Required(screen): {
            vol.Required("portrait"): LAYOUT,
            vol.Optional("landscape", default=None): vol.Any(None, LAYOUT),
        }
        for screen in SCREENS
    }
)


def layouts(screens: dict[str, Any]) -> Iterator[dict[str, Any]]:
    """Every layout of the screens: portrait and custom landscape of each screen."""
    for screen in screens.values():
        for orientation in ORIENTATIONS:
            if layout := screen.get(orientation):
                yield layout


def iter_elements(screens: dict[str, Any]) -> Iterator[dict[str, Any]]:
    """Every element and background of the screens (empty columns skipped)."""
    for layout in layouts(screens):
        if background := layout.get("background"):
            yield background
        for rows in layout["zones"].values():
            for row in rows:
                yield from (cell for cell in row["columns"] if cell)
