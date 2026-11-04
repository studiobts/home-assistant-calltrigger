"""Tests of the license verification."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta

from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
import jwt

from custom_components.call_bridge.security.license import (
    UNVERIFIED_PLAN,
    relay_token_hash,
    verify_license,
)

PRIVATE_KEY = Ed25519PrivateKey.generate()
PUBLIC_PEM = (
    PRIVATE_KEY.public_key()
    .public_bytes(
        serialization.Encoding.PEM, serialization.PublicFormat.SubjectPublicKeyInfo
    )
    .decode()
)


def _sign(relay_token: str, expires_in: timedelta, key=PRIVATE_KEY) -> str:
    claims = {
        "plan": "pro",
        "capabilities": {"devices.max": 10},
        "rth": relay_token_hash(relay_token),
        "exp": datetime.now(UTC) + expires_in,
    }
    return jwt.encode(claims, key, algorithm="EdDSA")


def test_valid_license() -> None:
    """A license signed by the relay for this device is accepted."""
    result = verify_license(_sign("tok", timedelta(days=7)), "tok", PUBLIC_PEM)
    assert result.plan == "pro"
    assert result.capabilities == {"devices.max": 10}


def test_invalid_licenses() -> None:
    """Expired, foreign, forged or missing licenses are unverified."""
    expired = _sign("tok", timedelta(seconds=-1))
    other_device = _sign("other", timedelta(days=7))
    forged = _sign("tok", timedelta(days=7), key=Ed25519PrivateKey.generate())
    for token in (expired, other_device, forged, None, "garbage"):
        assert verify_license(token, "tok", PUBLIC_PEM).plan == UNVERIFIED_PLAN
    # Without a configured public key nothing can be verified.
    assert (
        verify_license(_sign("tok", timedelta(days=7)), "tok", "").plan
        == UNVERIFIED_PLAN
    )
