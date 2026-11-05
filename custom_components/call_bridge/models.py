"""Data models of Call Bridge.

Call definitions are kept as plain dicts: they are produced by the panel, stored
as they are and sent to the app as they are. Their full shape is described by
``schema/call-definition.schema.json``; the TypedDicts below only document the
fields the integration itself reads.

Devices and running calls are dataclasses because they carry runtime state.
"""

from __future__ import annotations

from dataclasses import asdict, dataclass, field
from enum import StrEnum
from typing import Any, NotRequired, TypedDict

from homeassistant.core import CALLBACK_TYPE


class TriggerConfig(TypedDict):
    """A simple trigger. ``kind`` is one of: state, numeric, event.

    State triggers may also have a ``from`` key (a reserved word in Python,
    so it cannot be declared here).
    """

    kind: str
    entity_id: NotRequired[str]
    to: NotRequired[str]
    above: NotRequired[float]
    below: NotRequired[float]
    event_type: NotRequired[str]
    event_data: NotRequired[dict[str, Any]]


class ConditionConfig(TypedDict):
    """A simple condition. ``kind`` is one of: state, time."""

    kind: str
    entity_id: NotRequired[str]
    state: NotRequired[str]
    after: NotRequired[str]
    before: NotRequired[str]


class TargetsConfig(TypedDict):
    """Devices and users to call. Both empty means every device."""

    device_ids: list[str]
    user_ids: list[str]


class ActionConfig(TypedDict):
    """A button of the call screen.

    ``kind`` is one of:
    - ``service``: runs ``service`` with ``data`` in Home Assistant;
    - ``acknowledge``: takes the call over and stops ringing elsewhere;
    - ``hangup``: ends the call;
    - ``tel`` / ``url``: handled by the app only, never by the integration.
    """

    id: str
    kind: str
    label: str
    service: NotRequired[str]
    data: NotRequired[dict[str, Any]]
    # Name of the service data field filled with the code typed in the app
    # (e.g. "code" for alarm_control_panel.alarm_disarm).
    code_field: NotRequired[str]
    close_call_after: NotRequired[bool]
    device_ids: NotRequired[list[str]]


class CallDefinition(TypedDict):
    """A call configured from the panel (partial view, see module docstring)."""

    id: str
    name: str
    enabled: bool
    type: str
    priority: str
    triggers: list[TriggerConfig]
    conditions: list[ConditionConfig]
    targets: TargetsConfig
    ring: dict[str, Any]
    data_sources: list[dict[str, Any]]
    screens: dict[str, Any]
    actions: list[ActionConfig]


@dataclass
class Device:
    """A phone paired with this Home Assistant instance."""

    id: str
    user_id: str
    name: str
    platform: str
    app_version: str
    # Opaque token issued by the relay: the only address of the phone.
    # Empty when the phone has no push (it cannot ring).
    relay_token: str
    # Base64 AES-256 key used to encrypt push payloads for this device.
    encryption_key: str
    # Signed license as received from the app, and its verified content.
    license: str | None = None
    plan: str = "unverified"
    capabilities: dict[str, Any] = field(default_factory=dict)
    revoked: bool = False
    registered_at: str = ""
    last_seen: str = ""

    def as_dict(self) -> dict[str, Any]:
        """Serialize for storage."""
        return asdict(self)

    def as_public_dict(self) -> dict[str, Any]:
        """Serialize for the panel, without secrets."""
        data = self.as_dict()
        for secret in ("relay_token", "encryption_key", "license"):
            data.pop(secret)
        data["push_ready"] = bool(self.relay_token)
        return data


class CallState(StrEnum):
    """States of a running call."""

    RINGING = "ringing"
    ANSWERED = "answered"
    DECLINED = "declined"
    MISSED = "missed"
    CANCELLED = "cancelled"
    ENDED = "ended"


@dataclass
class Call:
    """A call instance, from the trigger until it ends."""

    id: str
    definition_id: str
    state: CallState
    started_at: str
    # Devices the call has been sent to (grows on escalation).
    device_ids: set[str]
    variables: dict[str, Any] = field(default_factory=dict)
    overrides: dict[str, Any] = field(default_factory=dict)
    # Results of the definition data sources (snapshots are only referenced).
    data: dict[str, Any] = field(default_factory=dict)
    images: dict[str, tuple[str, bytes]] = field(default_factory=dict)
    answered_by: str | None = None
    declined_by: set[str] = field(default_factory=set)
    escalated: bool = False
    ended_at: str | None = None
    unsub_timeout: CALLBACK_TYPE | None = None

    @property
    def is_active(self) -> bool:
        """Return True while the call is ringing or answered."""
        return self.state in (CallState.RINGING, CallState.ANSWERED)

    def as_dict(self) -> dict[str, Any]:
        """Serialize for the app and the panel."""
        return {
            "id": self.id,
            "definition_id": self.definition_id,
            "state": self.state,
            "started_at": self.started_at,
            "ended_at": self.ended_at,
            "device_ids": sorted(self.device_ids),
            "answered_by": self.answered_by,
            "variables": self.variables,
            "overrides": self.overrides,
            "data": self.data,
        }
