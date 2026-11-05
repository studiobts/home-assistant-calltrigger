"""Verification of the licenses issued by the relay.

The relay is the only party enforcing the free/pro limits (see project plan,
section 12). The integration verifies licenses as an additional defense and to
show the plan of each device in the panel; an invalid license never blocks
the integration, the device is simply shown as "unverified".

A license is a compact JWS signed with Ed25519 (alg ``EdDSA``) with claims:
- ``plan``: plan name (e.g. "free", "pro");
- ``capabilities``: mapping capability id -> value (bool or number);
- ``rth``: SHA-256 hex digest of the device relay token (binds the license
  to one device);
- ``exp``: expiry timestamp.
"""

from __future__ import annotations

from dataclasses import dataclass, field
import hashlib
from typing import Any

import jwt

from ..const import RELAY_PUBLIC_KEY_PEM

UNVERIFIED_PLAN = "unverified"


@dataclass(frozen=True)
class License:
    """Verified content of a license."""

    plan: str = UNVERIFIED_PLAN
    capabilities: dict[str, Any] = field(default_factory=dict)


def relay_token_hash(relay_token: str) -> str:
    """Return the digest used to bind a license to a relay token."""
    return hashlib.sha256(relay_token.encode()).hexdigest()


def verify_license(
    token: str | None, relay_token: str, public_key_pem: str = RELAY_PUBLIC_KEY_PEM
) -> License:
    """Return the verified license, or an unverified one if anything is wrong."""
    if not token or not relay_token or not public_key_pem:
        return License()
    try:
        claims = jwt.decode(
            token,
            public_key_pem,
            algorithms=["EdDSA"],
            options={"require": ["exp", "plan", "rth"]},
        )
    except jwt.PyJWTError:
        return License()
    if claims["rth"] != relay_token_hash(relay_token):
        return License()
    return License(plan=claims["plan"], capabilities=claims.get("capabilities", {}))
