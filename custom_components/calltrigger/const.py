"""Constants for the CallTrigger integration."""

from __future__ import annotations

from typing import Final

DOMAIN: Final = "calltrigger"

# Version of the protocol spoken between the integration and the mobile app.
# Bump it on every breaking change of the WebSocket API or of the config schema.
PROTOCOL_VERSION: Final = 1

# Persistent storage (.storage/calltrigger).
STORAGE_KEY: Final = DOMAIN
STORAGE_VERSION: Final = 1
# Call history kept by CallTrigger (.storage/calltrigger.history), optional.
HISTORY_STORAGE_KEY: Final = f"{DOMAIN}.history"

# Push relay (Firebase Cloud Functions). The URL is a constant on purpose:
# it must not be configurable, so a tampered config cannot redirect pushes.
RELAY_URL: Final = "https://calltrigger-app.web.app/api"

# Plans a phone reports (decided by the app and the relay, see the app's
# docs/free-plan.md). Only shown in the panel: the app applies the limits.
PLANS: Final = ("free", "trial", "pro")

# Frontend panel.
PANEL_URL_PATH: Final = "calltrigger"
PANEL_ELEMENT: Final = "calltrigger-panel"
PANEL_TITLE: Final = "CallTrigger"
# Registered by the icon set module served with the panel.
PANEL_ICON: Final = "calltrigger:logo"
FRONTEND_STATIC_URL: Final = "/calltrigger_static"

# Authenticated view serving call snapshots.
IMAGE_URL: Final = f"/api/{DOMAIN}/image/{{call_id}}/{{source_id}}"
# Exchange of a pairing code (QR) for an access token, by the app.
PAIR_URL: Final = f"/api/{DOMAIN}/pair"
# Link of the pairing QR, opened by the app.
PAIR_LINK: Final = "calltrigger://pair"

# Settings of the whole installation, sent to every phone with its config.
# Empty buffer values: the player defaults. WebRTC port: the one of the go2rtc
# built into Home Assistant (TCP).
DEFAULT_WEBRTC_PORT: Final = 18555
DEFAULT_SETTINGS: Final = {
    "stream": {
        "hls_buffer_ms": None,
        "hls_live_offset_ms": None,
        "webrtc_port": {"enabled": False, "host": "", "port": DEFAULT_WEBRTC_PORT},
    },
    # Latency tracing of the calls (see timing.py): pushes ask the phones to
    # report when each step happened.
    "diagnostics": {"trace_latency": False},
    # Call history kept by CallTrigger (see history.py), limited by number of
    # calls or by age. The events are always in the Home Assistant logbook.
    "history": {"enabled": True, "limit": "calls", "max_calls": 200, "max_days": 30},
}

# Call lifecycle.
DEFAULT_RING_TIMEOUT: Final = 30
DEFAULT_COOLDOWN: Final = 10
# Ended calls kept in memory (calls without the stored history, diagnostics).
HISTORY_SIZE: Final = 50
# Snapshots of ended calls are dropped after this delay (seconds).
IMAGE_RETENTION: Final = 600
# Config changes are pushed to devices after this debounce delay (seconds).
CONFIG_PUSH_DELAY: Final = 2

# Events fired on the Home Assistant bus.
EVENT_CALL_STARTED: Final = f"{DOMAIN}_call_started"
EVENT_CALL_ANSWERED: Final = f"{DOMAIN}_call_answered"
EVENT_CALL_DECLINED: Final = f"{DOMAIN}_call_declined"
EVENT_CALL_MISSED: Final = f"{DOMAIN}_call_missed"
EVENT_CALL_ENDED: Final = f"{DOMAIN}_call_ended"
# One phone confirmed or declined a call with a single screen.
EVENT_CALL_FEEDBACK: Final = f"{DOMAIN}_call_feedback"
EVENT_ACTION_EXECUTED: Final = f"{DOMAIN}_action_executed"
# Latency of a traced call on one phone (see timing.py).
EVENT_CALL_TIMING: Final = f"{DOMAIN}_call_timing"

# Push message kinds understood by the relay and the app.
PUSH_INCOMING_CALL: Final = "incoming_call"
PUSH_CALL_CANCELLED: Final = "call_cancelled"
PUSH_CONFIG_UPDATED: Final = "config_updated"

# Services.
SERVICE_TRIGGER_CALL: Final = "trigger_call"
SERVICE_CANCEL_CALL: Final = "cancel_call"
