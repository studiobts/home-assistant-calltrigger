"""Pairing of a new phone with a QR code.

The panel creates a one-time code for a Home Assistant user; the QR holds the
external address of Home Assistant and the code. The app exchanges the code
(``PairView``) for a long-lived access token of that user, listed in the
user's profile and revocable there like any other. The token is the only
way a phone can register (see ``register_device``): the store keeps the ids
of the tokens created here. Codes are random, valid
for ``PAIRING_CODE_TTL`` and used once, and only kept in memory: the QR is
worthless after it has been used or has expired.

The panel follows the pairings (``async_listen``) to show a phone as soon as
it has registered.

A token no phone registers with is deleted: its pairing was not completed, and
it would be an access the panel does not show.
"""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from datetime import timedelta
import secrets
import time
from typing import Any

from homeassistant.auth.models import TOKEN_TYPE_LONG_LIVED_ACCESS_TOKEN
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.event import async_track_time_interval
from homeassistant.util import dt as dt_util

from .store import CallTriggerStore

PAIRING_CODE_TTL = 600  # seconds
# Tokens of paired phones last as long as Home Assistant's own long-lived ones.
TOKEN_LIFETIME = timedelta(days=3650)
# A phone registers a few seconds after receiving its token.
REGISTRATION_TIMEOUT = timedelta(minutes=10)
CLEANUP_INTERVAL = timedelta(minutes=5)


@dataclass
class PairingCode:
    """A code waiting to be scanned."""

    user_id: str
    expires_at: float


@dataclass
class UsedCode:
    """A code already exchanged, kept for a while to tell the panel its outcome."""

    code: str
    expires_at: float
    # Set once the phone has registered: only then the pairing is complete.
    device_id: str | None = None


class PairingCodes:
    """One-time codes, in memory."""

    def __init__(self, hass: HomeAssistant, store: CallTriggerStore) -> None:
        """Start with no code."""
        self._hass = hass
        self._store = store
        self._codes: dict[str, PairingCode] = {}
        # By id of the refresh token the code was exchanged for.
        self._used: dict[str, UsedCode] = {}
        self._listeners: list[Callable[[], None]] = []

    @callback
    def async_start(self) -> Callable[[], None]:
        """Delete the unused tokens now and periodically; return the stop."""
        self._async_delete_unused()
        return async_track_time_interval(
            self._hass, self._async_delete_unused, CLEANUP_INTERVAL
        )

    @callback
    def _async_delete_unused(self, _now: Any = None) -> None:
        """Delete the tokens no phone has registered with in time."""
        used = {device.refresh_token_id for device in self._store.devices.values()}
        oldest = dt_util.utcnow() - REGISTRATION_TIMEOUT
        for token_id in self._store.pairing_tokens - used:
            token = self._hass.auth.async_get_refresh_token(token_id)
            if token and token.created_at > oldest:
                continue
            if token:
                self._hass.auth.async_remove_refresh_token(token)
            self._store.async_discard_pairing_token(token_id)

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
        names = {token.client_name for token in user.refresh_tokens.values()}
        name = f"CallTrigger: {phone_name} ({stamp})"
        suffix = 2
        while name in names:
            name = f"CallTrigger: {phone_name} ({stamp}, {suffix})"
            suffix += 1
        refresh_token = await self._hass.auth.async_create_refresh_token(
            user,
            client_name=name,
            client_icon="mdi:cellphone-sound",
            token_type=TOKEN_TYPE_LONG_LIVED_ACCESS_TOKEN,
            access_token_expiration=TOKEN_LIFETIME,
        )
        self._store.async_add_pairing_token(refresh_token.id)
        self._used[refresh_token.id] = UsedCode(
            code, time.time() + REGISTRATION_TIMEOUT.total_seconds()
        )
        return self._hass.auth.async_create_access_token(refresh_token)

    @callback
    def async_device_registered(self, token_id: str, device_id: str) -> None:
        """Complete the pairing of ``token_id``; later registrations change nothing."""
        used = self._used.get(token_id)
        if used is None or used.device_id is not None:
            return
        used.device_id = device_id
        for listener in list(self._listeners):
            listener()

    @callback
    def async_completed(self) -> dict[str, str]:
        """Return the device paired with each recently used code."""
        self._drop_expired()
        return {u.code: u.device_id for u in self._used.values() if u.device_id}

    @callback
    def async_listen(self, listener: Callable[[], None]) -> Callable[[], None]:
        """Call ``listener`` whenever a pairing is completed."""
        self._listeners.append(listener)
        return lambda: self._listeners.remove(listener)

    def _drop_expired(self) -> None:
        now = time.time()
        for code in [c for c, p in self._codes.items() if p.expires_at <= now]:
            del self._codes[code]
        for token_id in [t for t, u in self._used.items() if u.expires_at <= now]:
            del self._used[token_id]
