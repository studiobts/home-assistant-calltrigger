"""Constants for the Call Bridge integration."""

from __future__ import annotations

from typing import Final

DOMAIN: Final = "call_bridge"

# Version of the protocol spoken between the integration and the mobile app.
# Bump it on every breaking change of the WebSocket API or of the config schema.
PROTOCOL_VERSION: Final = 1

# Persistent storage (.storage/call_bridge).
STORAGE_KEY: Final = DOMAIN
STORAGE_VERSION: Final = 1

# Push relay (Firebase Cloud Functions). The URL is a constant on purpose:
# it must not be configurable, so a tampered config cannot redirect pushes.
RELAY_URL: Final = "https://call-bridge-for-home-assistant.web.app/api"

# Ed25519 public key (PEM) used to verify licenses signed by the relay.
RELAY_PUBLIC_KEY_PEM: Final = """-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAnl38fayBrWQg+wuTvY29xdyBffaQQ+qT4QiXngC1OA4=
-----END PUBLIC KEY-----
"""

# Frontend panel.
PANEL_URL_PATH: Final = "call-bridge"
PANEL_ELEMENT: Final = "call-bridge-panel"
PANEL_TITLE: Final = "Call Bridge"
PANEL_ICON: Final = "mdi:phone-ring"
FRONTEND_STATIC_URL: Final = "/call_bridge_static"

# Authenticated view serving call snapshots.
IMAGE_URL: Final = f"/api/{DOMAIN}/image/{{call_id}}/{{source_id}}"
# Exchange of a pairing code (QR) for an access token, by the app.
PAIR_URL: Final = f"/api/{DOMAIN}/pair"
# Link of the pairing QR, opened by the app.
PAIR_LINK: Final = "callbridge://pair"

# Settings of the whole installation, sent to every phone with its config.
# Empty buffer values: the player defaults. WebRTC port: the one of the go2rtc
# built into Home Assistant (TCP).
DEFAULT_WEBRTC_PORT: Final = 18555
DEFAULT_SETTINGS: Final = {
    "stream": {
        "hls_buffer_ms": None,
        "hls_live_offset_ms": None,
        "webrtc_port": {"enabled": False, "host": "", "port": DEFAULT_WEBRTC_PORT},
    }
}

# Call lifecycle.
DEFAULT_RING_TIMEOUT: Final = 30
DEFAULT_COOLDOWN: Final = 10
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
EVENT_ACTION_EXECUTED: Final = f"{DOMAIN}_action_executed"

# Push message kinds understood by the relay and the app.
PUSH_INCOMING_CALL: Final = "incoming_call"
PUSH_CALL_CANCELLED: Final = "call_cancelled"
PUSH_CONFIG_UPDATED: Final = "config_updated"

# Services.
SERVICE_TRIGGER_CALL: Final = "trigger_call"
SERVICE_CANCEL_CALL: Final = "cancel_call"
