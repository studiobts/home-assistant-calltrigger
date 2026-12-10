"""Screens of a definition: zones, rows with columns, references."""

from __future__ import annotations

import copy

import pytest
import voluptuous as vol

from custom_components.calltrigger.const import DOMAIN
from custom_components.calltrigger.screens import SCREENS_SCHEMA, iter_elements
from homeassistant.core import HomeAssistant

from .conftest import DOORBELL, one_page
from .test_integration import _cmd


def _screens(*rows: dict, landscape: dict | None = None) -> dict:
    layout = {"zones": {"middle": list(rows)}}
    return {
        "ringing": one_page(layout, landscape),
        "active": one_page({"zones": {}}),
    }


def test_valid_screens_are_completed() -> None:
    """Defaults: row alignment, empty zones, automatic landscape."""
    screens = SCREENS_SCHEMA(_screens({"columns": [{"type": "spacer"}, None]}))
    ringing = screens["ringing"]["pages"][0]
    assert ringing["landscape"] is None
    assert ringing["portrait"]["zones"]["top"] == []
    assert ringing["portrait"]["zones"]["middle"][0]["valign"] == "center"
    assert screens["active"]["pages"][0]["portrait"]["zones"] == {
        "top": [],
        "middle": [],
        "bottom": [],
    }


@pytest.mark.parametrize(
    "row",
    [
        {"columns": [None] * 5},
        {"columns": []},
        {"columns": [{"type": "text", "text": "a", "span": 4}]},
        {"columns": [{"type": "text", "text": "a", "source": "b"}]},
        {"columns": [{"type": "text", "color": "red"}]},
        {"columns": [{"type": "button"}]},
        {"columns": [{"type": "unknown"}]},
        {"columns": [{"type": "text", "style": "title"}]},
        {"valign": "middle", "columns": [None]},
    ],
)
def test_invalid_rows_refused(row: dict) -> None:
    """Column count, span, exclusive contents, colours, required and unknown fields."""
    with pytest.raises(vol.Invalid):
        SCREENS_SCHEMA(_screens(row))


def test_unknown_zone_refused() -> None:
    """Only top, middle and bottom."""
    screens = _screens()
    screens["ringing"]["pages"][0]["portrait"]["zones"]["side"] = []
    with pytest.raises(vol.Invalid):
        SCREENS_SCHEMA(screens)


def _page(page_id: str, text: str) -> dict:
    row = {"columns": [{"type": "text", "text": text}]}
    return {"id": page_id, "portrait": {"zones": {"middle": [row]}}}


def test_pages_around_the_main_one() -> None:
    """Pages on both sides of the main one, all covered by iter_elements."""
    screens = _screens()
    screens["ringing"] = {
        "main": "door",
        "pages": [
            _page("yard", "left"),
            _page("door", "main"),
            _page("garage", "right"),
        ],
    }
    screens = SCREENS_SCHEMA(screens)
    assert [e["text"] for e in iter_elements(screens)] == ["left", "main", "right"]


@pytest.mark.parametrize(
    "screen",
    [
        {"main": "door", "pages": []},
        {"main": "other", "pages": [_page("door", "a")]},
        {"main": "door", "pages": [_page("door", "a"), _page("door", "b")]},
        {"pages": [_page("door", "a")]},
    ],
)
def test_invalid_pages_refused(screen: dict) -> None:
    """At least one page, unique ids, main among them."""
    screens = _screens() | {"ringing": screen}
    with pytest.raises(vol.Invalid):
        SCREENS_SCHEMA(screens)


def test_iter_elements_covers_layouts_and_backgrounds() -> None:
    """Portrait, custom landscape and backgrounds; empty columns skipped."""
    landscape = {
        "background": {"type": "stream", "camera_entity": "camera.yard", "dim": 30},
        "zones": {"top": [{"columns": [{"type": "divider"}]}]},
    }
    screens = SCREENS_SCHEMA(
        _screens({"columns": [{"type": "spacer"}, None]}, landscape=landscape)
    )
    assert [e["type"] for e in iter_elements(screens)] == [
        "spacer",
        "stream",
        "divider",
    ]


async def test_save_checks_screens_and_references(
    hass: HomeAssistant, setup_integration, hass_ws_client
) -> None:
    """Invalid screens and unknown sources or actions are refused on save."""
    admin = await hass_ws_client(hass)
    saved = await _cmd(admin, type=f"{DOMAIN}/definitions/save", definition=DOORBELL)
    assert saved["result"]["screens"]["ringing"]["pages"][0]["landscape"] is None

    for screens in (
        _screens({"columns": [None] * 5}),
        _screens({"columns": [{"type": "text", "source": "missing"}]}),
        _screens({"columns": [{"type": "button", "action_id": "missing"}]}),
    ):
        definition = copy.deepcopy(DOORBELL) | {"screens": screens}
        await admin.send_json_auto_id(
            {"type": f"{DOMAIN}/definitions/save", "definition": definition}
        )
        response = await admin.receive_json()
        assert response["error"]["code"] == "invalid_definition"
