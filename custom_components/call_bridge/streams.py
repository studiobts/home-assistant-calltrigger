"""Camera streams started as soon as a call starts.

Home Assistant starts an HLS stream on the first request and needs several
seconds (connect to the camera, wait for a keyframe, write the first
segments). Started here, in parallel with the push, the stream is ready by
the time the phone asks for it.

WebRTC cannot be prepared: each session belongs to one phone.
"""

from __future__ import annotations

import logging
from typing import Any

from homeassistant.components.camera import (
    CameraEntityFeature,
    get_camera_from_entity_id,
)
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError

from .models import CallDefinition

_LOGGER = logging.getLogger(__name__)

HLS = "hls"


def cameras_for(definition: CallDefinition, overrides: dict[str, Any]) -> set[str]:
    """Camera entities a call may stream, as the app chooses them."""
    cameras: set[str] = set()
    if preview := definition.get("options", {}).get("preview_stream_entity"):
        cameras.add(preview)
    for screen in definition.get("screens", {}).values():
        elements = [
            column["element"]
            for row in screen.get("rows", [])
            for column in row.get("columns", [])
        ]
        if background := screen.get("background"):
            elements.append(background)
        for element in elements:
            if element.get("type") != "stream":
                continue
            # The call override replaces the configured camera (as in the app).
            if camera := overrides.get("camera_entity") or element.get("camera_entity"):
                cameras.add(camera)
    return cameras


async def async_prepare(
    hass: HomeAssistant, entity_id: str, idle_timeout: float
) -> None:
    """Start the HLS stream of a camera, kept for ``idle_timeout`` seconds unwatched."""
    try:
        camera = get_camera_from_entity_id(hass, entity_id)
        if CameraEntityFeature.STREAM not in camera.supported_features:
            return
        if not (stream := await camera.async_create_stream()):
            return
        # Without viewers Home Assistant stops HLS after 30 s; a call may ring
        # longer. An existing output keeps its own timeout.
        stream.add_provider(HLS, timeout=int(idle_timeout))
        await stream.start()
    except HomeAssistantError as err:
        _LOGGER.warning("Stream of %s not started in advance: %s", entity_id, err)
        return
    _LOGGER.debug("Stream of %s started in advance", entity_id)
