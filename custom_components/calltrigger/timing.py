"""Latency tracing of the calls (optional, Settings > Diagnostics in the panel).

When enabled, every call records when each hop happened, from the trigger to
the phone ringing and showing the call screen:

    trigger ─▶ push sent ─▶ relay accepted ─▶ phone received ─▶ ringing ─▶ screen ─▶ call loaded
       (ha)        (relay)        (delivery)          (phone)      (open)     (load)

Clocks: Home Assistant times use its wall clock (ms since the epoch). The
relay only reports durations, so its clock never matters. The phone measures
on its monotonic clock and is anchored to the Home Assistant clock with a
round trip (``calltrigger/time``, as NTP does): the error of every phone time
is at most half of that round trip (``sync_error_ms``).
"""

from __future__ import annotations

import time
from typing import Any

# Phone marks, in the order they happen.
PHONE_MARKS = ("received", "notified", "opened", "screen", "loaded")


def now_ms() -> float:
    """Home Assistant wall clock, in ms since the epoch."""
    return time.time() * 1000


def new_trace(triggered_at: float) -> dict[str, Any]:
    """Timing of a new traced call."""
    return {"trigger_at": triggered_at, "started_at": now_ms(), "devices": {}}


def apply_phone_report(device_trace: dict[str, Any], report: dict[str, Any]) -> None:
    """Convert the phone marks to the Home Assistant clock and summarize."""
    sync = report["sync"]
    # The server time was read halfway through the round trip, at most.
    midpoint = (sync["sent"] + sync["received"]) / 2
    offset = sync["server_time"] - midpoint
    device_trace["phone"] = {
        "marks": {
            name: report["marks"][name] + offset
            for name in PHONE_MARKS
            if name in report["marks"]
        },
        "sync_error_ms": (sync["received"] - sync["sent"]) / 2,
        "fcm": report.get("fcm", {}),
        "device": report.get("device", {}),
    }


def _span(start: float | None, end: float | None) -> int | None:
    if start is None or end is None:
        return None
    return round(end - start)


def summarize(trace: dict[str, Any], device_id: str) -> dict[str, Any]:
    """Duration of each hop for one phone, in ms (None when unknown).

    ``total_ms`` goes from the trigger to the phone ringing.
    """
    device = trace["devices"].get(device_id, {})
    relay = device.get("relay") or {}
    phone = device.get("phone") or {}
    marks = phone.get("marks", {})
    fcm = phone.get("fcm", {})
    sent, done = device.get("push_sent_at"), device.get("push_done_at")
    relay_ms = _span(sent, done)
    lookup, send = relay.get("lookup_ms"), relay.get("fcm_ms")
    return {
        "total_ms": _span(trace["trigger_at"], marks.get("notified")),
        "ha_ms": _span(trace["trigger_at"], sent),
        "relay_ms": relay_ms,
        # Part of relay_ms: network both ways plus the start of a cold instance.
        "relay_network_ms": (
            round(relay_ms - lookup - send)
            if None not in (relay_ms, lookup, send)
            else None
        ),
        "relay_lookup_ms": lookup,
        "relay_fcm_ms": send,
        "relay_cold_start": relay.get("cold_start"),
        # From the relay answer to the phone: FCM delivery (plus the way back
        # of the relay answer, a few ms).
        "delivery_ms": _span(done, marks.get("received")),
        "phone_ms": _span(marks.get("received"), marks.get("notified")),
        # Until the call screen shows (includes the user tapping the
        # notification when the phone is unlocked).
        "open_ms": _span(marks.get("notified"), marks.get("screen")),
        "load_ms": _span(marks.get("screen"), marks.get("loaded")),
        "sync_error_ms": (
            round(phone["sync_error_ms"]) if "sync_error_ms" in phone else None
        ),
        # FCM lowers the priority of the pushes of apps it considers abusive,
        # and those wait for the phone to leave Doze.
        "fcm_downgraded": (
            fcm["priority"] != fcm["original_priority"]
            if "priority" in fcm and "original_priority" in fcm
            else None
        ),
        "push_result": device.get("push_result"),
    }


def with_summary(trace: dict[str, Any] | None) -> dict[str, Any] | None:
    """A call trace with the summary of each phone (panel, diagnostics)."""
    if trace is None:
        return None
    return {
        **trace,
        "summary": {
            device_id: summarize(trace, device_id) for device_id in trace["devices"]
        },
    }
