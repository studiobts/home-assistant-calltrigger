"""Latency tracing of the calls (Settings > Diagnostics)."""

from __future__ import annotations

from pytest_homeassistant_custom_component.common import async_capture_events

from custom_components.calltrigger.const import DOMAIN, EVENT_CALL_TIMING
from custom_components.calltrigger.diagnostics import (
    async_get_config_entry_diagnostics,
)
from custom_components.calltrigger.timing import apply_phone_report, summarize
from homeassistant.core import HomeAssistant

from .conftest import DOORBELL, RELAY_MS, new_key
from .test_integration import DEVICE_A, _cmd, _register

TRACING = {
    "stream": {
        "hls_buffer_ms": None,
        "hls_live_offset_ms": None,
        "webrtc_port": {"enabled": False, "host": "", "port": 18555},
    },
    "diagnostics": {"trace_latency": True},
    "history": {"enabled": True, "limit": "calls", "max_calls": 200, "max_days": 30},
}


async def _ring(hass: HomeAssistant, admin, pushes: list) -> dict:
    """Save the doorbell, press it and return the push of the call."""
    assert (await _cmd(admin, type=f"{DOMAIN}/definitions/save", definition=DOORBELL))[
        "success"
    ]
    pushes.clear()
    hass.states.async_set("binary_sensor.doorbell", "off")
    hass.states.async_set("binary_sensor.doorbell", "on")
    await hass.async_block_till_done()
    return next(p for p in pushes if p["kind"] == "incoming_call")["payload"]


async def test_untraced_by_default(
    hass: HomeAssistant, setup_integration, pushes, hass_ws_client
) -> None:
    """Without tracing the push has no trace flag and reports are ignored."""
    admin = await hass_ws_client(hass)
    settings = (await _cmd(admin, type=f"{DOMAIN}/settings/get"))["result"]
    assert settings["diagnostics"] == {"trace_latency": False}
    await _register(admin, DEVICE_A, new_key())

    payload = await _ring(hass, admin, pushes)
    assert "trace" not in payload
    history = (await _cmd(admin, type=f"{DOMAIN}/history"))["result"]
    assert history[0]["timing"] is None


async def test_traced_call_report(
    hass: HomeAssistant, setup_integration, pushes, hass_ws_client
) -> None:
    """HA and relay times, the phone report anchored on the HA clock, the event."""
    admin = await hass_ws_client(hass)
    assert (await _cmd(admin, type=f"{DOMAIN}/settings/save", settings=TRACING))[
        "success"
    ]
    await _register(admin, DEVICE_A, new_key())
    events = async_capture_events(hass, EVENT_CALL_TIMING)

    payload = await _ring(hass, admin, pushes)
    assert payload["trace"] is True
    call_id = payload["call_id"]

    # The phone clock starts at 0 (monotonic): only the round trip anchors it.
    server = (await _cmd(admin, type=f"{DOMAIN}/time", device_id=DEVICE_A))["result"][
        "now"
    ]
    history = (await _cmd(admin, type=f"{DOMAIN}/history"))["result"]
    trace = history[0]["timing"]["devices"][DEVICE_A]
    # The phone received the push 500 ms after the relay answer; on its clock
    # the round trip of `time` went from 1000 to 1040.
    received_ha = trace["push_done_at"] + 500
    phone_offset = server - 1020
    received = received_ha - phone_offset
    report = {
        "marks": {
            "received": received,
            "notified": received + 30,
            "screen": received + 800,
            "loaded": received + 1100,
        },
        "sync": {"sent": 1000, "received": 1040, "server_time": server},
        "fcm": {"priority": 1, "original_priority": 1, "sent_time": 1.0},
        "device": {"idle": True, "network": "wifi"},
    }
    response = await _cmd(
        admin,
        type=f"{DOMAIN}/report_timing",
        device_id=DEVICE_A,
        call_id=call_id,
        report=report,
    )
    assert response["success"]

    assert len(events) == 1
    data = events[0].data
    assert data["call_id"] == call_id
    assert data["device_id"] == DEVICE_A
    assert data["relay_ms"] == RELAY_MS
    assert data["relay_network_ms"] == RELAY_MS - 100
    assert data["delivery_ms"] == 500
    assert data["phone_ms"] == 30
    assert data["open_ms"] == 770
    assert data["load_ms"] == 300
    assert data["sync_error_ms"] == 20
    assert data["fcm_downgraded"] is False
    assert data["total_ms"] >= data["relay_ms"] + 530

    # A second report of the same phone is ignored.
    report["marks"]["notified"] += 5000
    await _cmd(
        admin,
        type=f"{DOMAIN}/report_timing",
        device_id=DEVICE_A,
        call_id=call_id,
        report=report,
    )
    assert len(events) == 1

    history = (await _cmd(admin, type=f"{DOMAIN}/history"))["result"]
    assert history[0]["timing"]["summary"][DEVICE_A]["phone_ms"] == 30
    diagnostics = await async_get_config_entry_diagnostics(hass, setup_integration)
    assert diagnostics["calls"][0]["timing"]["summary"][DEVICE_A]["delivery_ms"] == 500


def test_summary_without_phone_report() -> None:
    """A phone that never reported: only the Home Assistant and relay steps."""
    trace = {
        "trigger_at": 1000.0,
        "started_at": 1001.0,
        "devices": {
            "a": {
                "push_sent_at": 1010.0,
                "push_done_at": 1200.0,
                "push_result": "ok",
                "relay": {"lookup_ms": 50, "fcm_ms": 70, "cold_start": True},
            }
        },
    }
    summary = summarize(trace, "a")
    assert summary["ha_ms"] == 10
    assert summary["relay_ms"] == 190
    assert summary["relay_network_ms"] == 70
    assert summary["relay_cold_start"] is True
    assert summary["total_ms"] is None
    assert summary["delivery_ms"] is None

    apply_phone_report(
        trace["devices"]["a"],
        {
            "marks": {"received": 50.0, "notified": 60.0},
            "sync": {"sent": 100.0, "received": 110.0, "server_time": 1455.0},
        },
    )
    # Phone 105 = HA 1455: received at HA 1400, ringing at 1410.
    summary = summarize(trace, "a")
    assert summary["delivery_ms"] == 200
    assert summary["total_ms"] == 410
    assert summary["sync_error_ms"] == 5
