"""Data models of CallTrigger.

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


class TargetsConfig(TypedDict):
    """Devices to call: every device (``all``), or the listed devices and users."""

    all: bool
    device_ids: list[str]
    user_ids: list[str]


class ActionConfig(TypedDict):
    """What a button of the call screen does (its look is in the button element).

    ``kind`` is one of:
    - ``perform``: performs one Home Assistant action, ``perform`` as the
      "Perform action" of a dashboard button (``perform_action``, ``target``,
      ``data``); with ``requires_code`` the typed code is sent as ``code``;
    - ``script``: starts ``script``, a Home Assistant script entity: its mode
      (single, parallel, queued...), traces and editor are Home Assistant's;
    - ``acknowledge``: takes the call over and stops ringing elsewhere;
    - ``hangup``: ends the call;
    - ``tel`` / ``url``: handled by the app only, never by the integration.
    """

    id: str
    kind: str
    label: str
    perform: NotRequired[dict[str, Any]]
    script: NotRequired[str]
    # The app asks for a code (e.g. alarm PIN): the ``code`` field of the
    # action, or {{ code }} in the script.
    requires_code: NotRequired[bool]
    close_call_after: NotRequired[bool]
    device_ids: NotRequired[list[str]]


class CallDefinition(TypedDict):
    """A call configured from the panel (partial view, see module docstring)."""

    id: str
    name: str
    enabled: bool
    priority: str
    # Home Assistant automation formats (native trigger / condition editors).
    triggers: list[dict[str, Any]]
    conditions: list[dict[str, Any]]
    targets: TargetsConfig
    ring: dict[str, Any]
    data_sources: list[dict[str, Any]]
    screens: dict[str, Any]
    actions: list[ActionConfig]
    options: dict[str, Any]


def is_single_screen(definition: CallDefinition) -> bool:
    """Whether the call has one screen: no active call screen after an answer."""
    return definition.get("options", {}).get("single_screen", False)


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
    # Home Assistant refresh token created by the pairing of this phone: the
    # phone only works with it, and it is deleted with the device.
    refresh_token_id: str
    # Plan reported by the app at every registration (free, trial, pro).
    plan: str = "free"
    # Manufacturer, model and screen metrics reported by the app, used by the
    # designer to preview the phone (see app-protocol.md).
    hardware: dict[str, Any] | None = None
    revoked: bool = False
    registered_at: str = ""
    last_seen: str = ""

    def as_dict(self) -> dict[str, Any]:
        """Serialize for storage."""
        return asdict(self)

    def as_public_dict(self) -> dict[str, Any]:
        """Serialize for the panel, without secrets."""
        data = self.as_dict()
        for secret in ("relay_token", "encryption_key", "refresh_token_id"):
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
    # ``trigger`` variable of the trigger that started the call (empty when
    # started by the service): available to the templates and the scripts,
    # never sent to the phones (it holds Home Assistant objects).
    trigger: dict[str, Any] = field(default_factory=dict)
    overrides: dict[str, Any] = field(default_factory=dict)
    # Results of the definition data sources (snapshots are only referenced).
    data: dict[str, Any] = field(default_factory=dict)
    images: dict[str, tuple[str, bytes]] = field(default_factory=dict)
    answered_by: str | None = None
    # Who answered, shown on the other phones: the name of the Home Assistant
    # user owning the phone, or the phone name.
    answered_by_name: str | None = None
    declined_by: set[str] = field(default_factory=set)
    # Single screen calls only. What each phone replied, by device id:
    # ``{"name", "feedback" ("confirmed" or "declined"), "at"}``.
    feedback: dict[str, dict[str, str]] = field(default_factory=dict)
    # Phones that confirmed and still show the call.
    viewing: set[str] = field(default_factory=set)
    escalated: bool = False
    ended_at: str | None = None
    # Latency trace (see timing.py), only when tracing is enabled; shown in
    # the panel history and the diagnostics, never sent to the phones.
    timing: dict[str, Any] | None = None
    unsub_timeout: CALLBACK_TYPE | None = None
    # Timer dropping the snapshots some time after the end of the call.
    unsub_images: CALLBACK_TYPE | None = None

    @property
    def template_variables(self) -> dict[str, Any]:
        """Variables of the templates and scripts of the call."""
        return {**self.variables, "trigger": self.trigger}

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
            "answered_by_name": self.answered_by_name,
            "variables": self.variables,
            "overrides": self.overrides,
            "data": self.data,
        }
