"""Camera streams started when a call starts."""

from __future__ import annotations

import copy
from unittest.mock import AsyncMock, MagicMock, patch

from custom_components.call_bridge import streams
from custom_components.call_bridge.const import DOMAIN
from homeassistant.components.camera import CameraEntityFeature
from homeassistant.core import HomeAssistant

from .conftest import DOORBELL
from .test_integration import _cmd


def _stream_row(camera: str | None) -> dict:
    element = {"type": "stream"} | ({"camera_entity": camera} if camera else {})
    return {"columns": [element]}


def _definition() -> dict:
    definition = copy.deepcopy(DOORBELL)
    definition["options"] = {"preview_stream_entity": "camera.preview"}
    definition["screens"] = {
        "ringing": {
            "portrait": {
                "zones": {"top": [_stream_row("camera.door"), {"columns": [None]}]},
            },
            "landscape": {
                "background": {"type": "stream", "camera_entity": "camera.yard"},
                "zones": {"middle": [{"columns": [{"type": "text", "text": "Hi"}]}]},
            },
        },
        "active": {
            "portrait": {
                "background": {"type": "snapshot", "source": "title"},
                "zones": {"bottom": [_stream_row("camera.door")]},
            },
        },
    }
    return definition


def test_cameras_of_a_definition() -> None:
    """Preview, stream elements and stream backgrounds; the override replaces cameras."""
    assert streams.cameras_for(_definition(), {}) == {
        "camera.preview",
        "camera.door",
        "camera.yard",
    }
    assert streams.cameras_for(_definition(), {"camera_entity": "camera.other"}) == {
        "camera.preview",
        "camera.other",
    }
    assert streams.cameras_for(DOORBELL, {}) == set()


async def test_streams_start_with_the_call(
    hass: HomeAssistant, setup_integration, hass_ws_client
) -> None:
    """Every camera starts at once, kept for the whole ringing (escalation included)."""
    admin = await hass_ws_client(hass)
    definition = _definition()
    definition["ring"]["escalation"] = {
        "targets": {"device_ids": [], "user_ids": []},
        "timeout": 10,
    }
    await _cmd(admin, type=f"{DOMAIN}/definitions/save", definition=definition)

    with patch.object(streams, "async_prepare", AsyncMock()) as prepare:
        await hass.services.async_call(
            DOMAIN, "trigger_call", {"call_id": "front_door"}, blocking=True
        )
        await hass.async_block_till_done()
    assert sorted(c.args[1:] for c in prepare.call_args_list) == [
        ("camera.door", 40),
        ("camera.preview", 40),
        ("camera.yard", 40),
    ]


async def test_prepare_starts_hls(hass: HomeAssistant) -> None:
    """HLS output with the ringing time as idle timeout; cameras without streams are skipped."""
    stream = MagicMock(start=AsyncMock())
    camera = MagicMock(supported_features=CameraEntityFeature.STREAM)
    camera.async_create_stream = AsyncMock(return_value=stream)
    with patch.object(streams, "get_camera_from_entity_id", return_value=camera):
        await streams.async_prepare(hass, "camera.door", 40)
    stream.add_provider.assert_called_once_with("hls", timeout=40)
    stream.start.assert_awaited_once()

    camera.supported_features = CameraEntityFeature(0)
    camera.async_create_stream.reset_mock()
    with patch.object(streams, "get_camera_from_entity_id", return_value=camera):
        await streams.async_prepare(hass, "camera.door", 40)
    camera.async_create_stream.assert_not_called()
