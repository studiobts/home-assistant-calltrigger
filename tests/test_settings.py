"""Settings of the installation, sent to the phones with their config."""

from __future__ import annotations

from custom_components.calltrigger.const import DOMAIN
from homeassistant.core import HomeAssistant

from .conftest import new_key
from .test_integration import DEVICE_A, _cmd, _register

SETTINGS = {
    "stream": {
        "hls_buffer_ms": 800,
        "hls_live_offset_ms": None,
        "webrtc_port": {"enabled": True, "host": "", "port": 41239},
    },
    "diagnostics": {"trace_latency": False},
    "history": {"enabled": True, "limit": "days", "max_calls": 200, "max_days": 7},
}


async def test_settings_saved_and_sent_to_phones(
    hass: HomeAssistant, setup_integration, hass_ws_client
) -> None:
    """Defaults, save, invalid values refused, config of the phone updated."""
    admin = await hass_ws_client(hass)
    defaults = (await _cmd(admin, type=f"{DOMAIN}/settings/get"))["result"]
    assert defaults["stream"]["webrtc_port"] == {
        "enabled": False,
        "host": "",
        "port": 18555,
    }
    assert defaults["stream"]["hls_buffer_ms"] is None

    await _register(admin, DEVICE_A, new_key())
    before = (await _cmd(admin, type=f"{DOMAIN}/get_config", device_id=DEVICE_A))[
        "result"
    ]
    assert before["settings"] == defaults

    saved = await _cmd(admin, type=f"{DOMAIN}/settings/save", settings=SETTINGS)
    assert saved["result"] == SETTINGS
    after = (await _cmd(admin, type=f"{DOMAIN}/get_config", device_id=DEVICE_A))[
        "result"
    ]
    assert after["settings"] == SETTINGS
    assert after["config_version"] > before["config_version"]

    bad = {
        "stream": {
            **SETTINGS["stream"],
            "webrtc_port": {"enabled": True, "host": "", "port": 70000},
        }
    }
    assert not (await _cmd(admin, type=f"{DOMAIN}/settings/save", settings=bad))[
        "success"
    ]
    assert (await _cmd(admin, type=f"{DOMAIN}/settings/get"))["result"] == SETTINGS
