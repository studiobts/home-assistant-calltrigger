"""HTTP views.

Snapshots are served by an authenticated view instead of being put in the
push, which is size-limited and travels through third parties. Pairing codes
are exchanged by an unauthenticated view: the code is the authentication.
"""

from __future__ import annotations

from http import HTTPStatus

from aiohttp import web
import voluptuous as vol

from homeassistant.components.http import KEY_HASS, KEY_HASS_USER, HomeAssistantView
from homeassistant.components.http.ban import log_invalid_auth, process_success_login

from ..const import DOMAIN, IMAGE_URL, PAIR_URL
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


PAIR_SCHEMA = vol.Schema(
    {
        vol.Required("code"): vol.All(str, vol.Length(min=20, max=128)),
        # Same limit as the device name of register_device.
        vol.Required("name"): vol.All(str, vol.Length(min=1, max=100)),
    }
)


class PairView(HomeAssistantView):
    """Exchange a pairing code of the QR for a long-lived access token.

    Wrong codes count as failed logins: with ``ip_ban_enabled`` the address is
    banned like for a wrong password.
    """

    url = PAIR_URL
    name = f"api:{DOMAIN}:pair"
    requires_auth = False

    @log_invalid_auth
    async def post(self, request: web.Request) -> web.Response:
        """Return ``{"access_token"}`` for a valid code."""
        hass = request.app[KEY_HASS]
        data = get_runtime(hass)
        try:
            body = PAIR_SCHEMA(await request.json())
        except (ValueError, vol.Invalid):
            return self.json_message("Invalid request", HTTPStatus.BAD_REQUEST)
        token = data and await data.pairing.async_exchange(body["code"], body["name"])
        if not token:
            return self.json_message("Invalid or expired code", HTTPStatus.UNAUTHORIZED)
        process_success_login(request)
        return self.json({"access_token": token})
