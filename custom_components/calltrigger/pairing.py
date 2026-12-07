"""Pairing of a new phone with a QR code.

The panel creates a one-time code for a Home Assistant user; the QR holds the
external address of Home Assistant and the code. The app exchanges the code
(``PairView``) for a long-lived access token of that user, listed in the
user's profile and revocable there like any other. Codes are random, valid
for ``PAIRING_CODE_TTL`` and used once, and only kept in memory: the QR is
worthless after it has been used or has expired.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import timedelta
import secrets
import time

from homeassistant.auth.models import TOKEN_TYPE_LONG_LIVED_ACCESS_TOKEN
from homeassistant.core import HomeAssistant, callback
from homeassistant.util import dt as dt_util

PAIRING_CODE_TTL = 600  # seconds
# Tokens of paired phones last as long as Home Assistant's own long-lived ones.
TOKEN_LIFETIME = timedelta(days=3650)


@dataclass
class PairingCode:
    """A code waiting to be scanned."""

    user_id: str
    expires_at: float


class PairingCodes:
    """One-time codes, in memory."""

    def __init__(self, hass: HomeAssistant) -> None:
        """Start with no code."""
        self._hass = hass
        self._codes: dict[str, PairingCode] = {}

    @callback
    def async_create(self, user_id: str) -> tuple[str, float]:
        """Return a new code for ``user_id`` and its expiry (epoch seconds)."""
        self._drop_expired()
        code = secrets.token_urlsafe(32)
        expires_at = time.time() + PAIRING_CODE_TTL
        self._codes[code] = PairingCode(user_id, expires_at)
        return code, expires_at

    async def async_exchange(self, code: str, phone_name: str) -> str | None:
        """Use a code: a long-lived access token of its user, or None."""
        self._drop_expired()
        pairing = self._codes.pop(code, None)
        if pairing is None:
            return None
        user = await self._hass.auth.async_get_user(pairing.user_id)
        if user is None or not user.is_active:
            return None
        # The name must be unique among the long-lived tokens of the user.
        stamp = dt_util.now().strftime("%Y-%m-%d %H:%M:%S")
        refresh_token = await self._hass.auth.async_create_refresh_token(
            user,
            client_name=f"CallTrigger: {phone_name} ({stamp})",
            client_icon="mdi:cellphone-sound",
            token_type=TOKEN_TYPE_LONG_LIVED_ACCESS_TOKEN,
            access_token_expiration=TOKEN_LIFETIME,
        )
        return self._hass.auth.async_create_access_token(refresh_token)

    def _drop_expired(self) -> None:
        now = time.time()
        for code in [c for c, p in self._codes.items() if p.expires_at <= now]:
            del self._codes[code]
