"""HTTP views.

Snapshots are served by an authenticated view instead of being put in the
push, which is size-limited and travels through third parties.
"""

from __future__ import annotations

from aiohttp import web

from homeassistant.components.http import KEY_HASS, KEY_HASS_USER, HomeAssistantView

from ..const import DOMAIN, IMAGE_URL
from ..runtime import get_runtime


class CallImageView(HomeAssistantView):
    """Serve the snapshots of a call.

    Access is granted to admins and to the users owning a device the call was
    sent to. Anything else gets a 404, so call ids cannot be probed.
    """

    url = IMAGE_URL
    name = f"api:{DOMAIN}:image"
    requires_auth = True

    async def get(
        self, request: web.Request, call_id: str, source_id: str
    ) -> web.Response:
        """Return one snapshot."""
        hass = request.app[KEY_HASS]
        user = request[KEY_HASS_USER]
        data = get_runtime(hass)
        if data is None:
            raise web.HTTPNotFound

        call = data.calls.calls.get(call_id)
        if call is None or source_id not in call.images:
            raise web.HTTPNotFound
        if not user.is_admin:
            owners = {
                device.user_id
                for device_id in call.device_ids
                if (device := data.devices.get_active(device_id))
            }
            if user.id not in owners:
                raise web.HTTPNotFound

        content_type, content = call.images[source_id]
        return web.Response(
            body=content,
            content_type=content_type,
            headers={"Cache-Control": "private, no-store"},
        )
