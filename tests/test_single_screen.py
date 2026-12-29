"""Calls with a single screen: every phone confirms or declines."""

from __future__ import annotations

import copy
from datetime import timedelta

import pytest
from pytest_homeassistant_custom_component.common import (
    async_capture_events,
    async_fire_time_changed,
)

from custom_components.calltrigger import logbook
from custom_components.calltrigger.const import (
    DOMAIN,
    EVENT_CALL_ANSWERED,
    EVENT_CALL_DECLINED,
    EVENT_CALL_ENDED,
    EVENT_CALL_FEEDBACK,
)
from homeassistant.core import HomeAssistant
from homeassistant.setup import async_setup_component
from homeassistant.util import dt as dt_util

from .conftest import DOORBELL, new_key, one_page
from .test_integration import DEVICE_A, DEVICE_B, _cmd, _register

SINGLE = copy.deepcopy(DOORBELL)
SINGLE["options"] = {"single_screen": True}
SINGLE["screens"]["ringing"] = one_page(
    {"zones": {"bottom": [{"columns": [{"type": "button", "action_id": "open"}]}]}}
)


@pytest.fixture
async def ring(
    hass: HomeAssistant, setup_integration, pushes, hass_ws_client, paired_client
):
    """Return a function that rings two phones and sends their commands."""
    admin = await hass_ws_client(hass)
    phones = {DEVICE_A: await paired_client(), DEVICE_B: await paired_client()}
    for device_id, client in phones.items():
        await _register(client, device_id, new_key())

    async def start(broadcast: bool = False):
        definition = copy.deepcopy(SINGLE)
        definition["ring"]["broadcast"] = broadcast
        saved = await _cmd(
            admin, type=f"{DOMAIN}/definitions/save", definition=definition
        )
        assert saved["success"], saved
        await hass.services.async_call(
            DOMAIN, "trigger_call", {"call_id": "front_door"}, blocking=True
        )
        call_id = next(p for p in pushes if p["kind"] == "incoming_call")["payload"][
            "call_id"
        ]
        pushes.clear()

        async def send(device_id: str, command: str, **fields) -> dict:
            return await _cmd(
                phones[device_id],
                type=f"{DOMAIN}/{command}",
                device_id=device_id,
                call_id=call_id,
                **fields,
            )

        return send

    async def history() -> dict:
        return (await _cmd(admin, type=f"{DOMAIN}/history"))["result"][0]

    start.history = history
    return start


def _feedback(record: dict) -> dict[str, str]:
    return {k: v["feedback"] for k, v in record["feedback"].items()}


async def test_released_apps_receive_the_screen_twice(ring) -> None:
    """Apps that do not know the option find an active screen: the same one."""
    send = await ring()
    definition = (await send(DEVICE_A, "get_call"))["result"]["definition"]
    assert definition["options"]["single_screen"] is True
    assert definition["screens"]["active"] == definition["screens"]["ringing"]
    assert all(a["visible_in"] == ["ringing", "active"] for a in definition["actions"])


async def test_first_confirmation_stops_every_phone(
    hass: HomeAssistant, ring, pushes, hass_admin_user
) -> None:
    """Without broadcast: one push to the others, naming who confirmed."""
    feedback = async_capture_events(hass, EVENT_CALL_FEEDBACK)
    answered = async_capture_events(hass, EVENT_CALL_ANSWERED)
    send = await ring()

    # The call stays open while the phone shows it (released apps, answer
    # from the notification).
    assert (await send(DEVICE_A, "answer"))["result"]["state"] == "answered"
    assert (await send(DEVICE_A, "hangup"))["result"]["state"] == "ended"
    assert [(p["device"], p["payload"]["state"]) for p in pushes] == [
        (DEVICE_B, "answered")
    ]
    assert len(answered) == 1
    assert len(feedback) == 1
    assert feedback[0].data["feedback"] == "confirmed"
    assert feedback[0].data["device_id"] == DEVICE_A
    assert feedback[0].data["name"] == hass_admin_user.name
    record = await ring.history()
    assert record["state"] == "ended"
    assert _feedback(record) == {DEVICE_A: "confirmed"}


async def test_every_phone_declines(hass: HomeAssistant, ring) -> None:
    """All negative: declined, as a call with two screens."""
    declined = async_capture_events(hass, EVENT_CALL_DECLINED)
    send = await ring()
    assert (await send(DEVICE_A, "decline"))["result"]["state"] == "ringing"
    assert (await send(DEVICE_B, "decline"))["result"]["state"] == "declined"
    assert len(declined) == 1
    assert _feedback(await ring.history()) == {
        DEVICE_A: "declined",
        DEVICE_B: "declined",
    }


@pytest.mark.parametrize(
    ("command", "expected"), [("decline", "declined"), ("answer", "confirmed")]
)
async def test_broadcast_waits_for_every_phone(
    hass: HomeAssistant, ring, pushes, command: str, expected: str
) -> None:
    """With broadcast each phone replies; the last one done ends the call."""
    ended = async_capture_events(hass, EVENT_CALL_ENDED)
    send = await ring(broadcast=True)
    await send(DEVICE_A, "answer")
    assert pushes[0]["payload"]["broadcast"] is True
    # Leaving does not stop the other phone.
    assert (await send(DEVICE_A, "hangup"))["result"]["state"] == "answered"
    assert len(pushes) == 1

    result = (await send(DEVICE_B, command))["result"]
    if command == "answer":
        # Still on screen: it ends when this phone closes it.
        assert result["state"] == "answered"
        result = (await send(DEVICE_B, "hangup"))["result"]
    assert result["state"] == "ended"
    assert result["answered_by"] == DEVICE_A
    assert len(ended) == 1
    assert _feedback(await ring.history()) == {
        DEVICE_A: "confirmed",
        DEVICE_B: expected,
    }


async def test_broadcast_ends_at_the_ring_timeout(
    hass: HomeAssistant, ring, pushes
) -> None:
    """A phone that never replies does not keep the call open."""
    ended = async_capture_events(hass, EVENT_CALL_ENDED)
    send = await ring(broadcast=True)
    await send(DEVICE_A, "answer")
    await send(DEVICE_A, "hangup")
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=31))
    await hass.async_block_till_done()
    assert [e.data["final_state"] for e in ended] == ["ended"]
    assert (DEVICE_B, "ended") in [
        (p["device"], p["payload"].get("state")) for p in pushes
    ]


async def test_only_the_first_feedback_counts(hass: HomeAssistant, ring) -> None:
    """A phone cannot change its reply, nor reply to a call that ended."""
    feedback = async_capture_events(hass, EVENT_CALL_FEEDBACK)
    send = await ring(broadcast=True)
    await send(DEVICE_A, "answer")
    await send(DEVICE_A, "answer")
    await send(DEVICE_A, "decline")
    assert [e.data["feedback"] for e in feedback] == ["confirmed"]
    await send(DEVICE_A, "hangup")
    await send(DEVICE_B, "decline")
    assert not (await send(DEVICE_B, "answer"))["success"]
    assert len(feedback) == 2


async def test_closing_button_ends_the_call_for_everyone(
    hass: HomeAssistant, ring, pushes
) -> None:
    """Also after a confirmation of a call that keeps ringing."""
    await async_setup_component(hass, "input_boolean", {"input_boolean": {"door": {}}})
    send = await ring(broadcast=True)
    await send(DEVICE_A, "answer")
    pushes.clear()
    result = await send(DEVICE_A, "run_action", action_id="open")
    assert result["result"]["state"] == "ended"
    assert [(p["device"], p["payload"]["state"]) for p in pushes] == [
        (DEVICE_B, "ended")
    ]


async def test_logbook_describes_the_feedback(hass: HomeAssistant, ring) -> None:
    """The logbook names who replied, and what."""
    feedback = async_capture_events(hass, EVENT_CALL_FEEDBACK)
    describe = {}
    logbook.async_describe_events(
        hass, lambda _domain, event, describer: describe.update({event: describer})
    )
    send = await ring()
    await send(DEVICE_A, "decline")
    entry = describe[EVENT_CALL_FEEDBACK](feedback[0])
    assert entry["message"].startswith("declined by ")
    assert entry["message"].endswith(f"on {DEVICE_A}")
