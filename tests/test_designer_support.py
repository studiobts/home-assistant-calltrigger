"""Data the designer needs from the integration: phone hardware, favourites."""

from __future__ import annotations

from custom_components.calltrigger.const import DOMAIN
from homeassistant.core import HomeAssistant

from .conftest import new_key
from .test_integration import DEVICE_A, _cmd

HARDWARE = {
    "manufacturer": "samsung",
    "model": "SM-A566B",
    "screen": {
        "width_dp": 412,
        "height_dp": 915,
        "density": 2.625,
        "insets": {"top": 32, "bottom": 24, "left": 0, "right": 0},
    },
}


async def test_register_with_hardware_listed(
    hass: HomeAssistant, setup_integration, hass_ws_client
) -> None:
    """The reported hardware is stored and given to the panel."""
    client = await hass_ws_client(hass)
    response = await _cmd(
        client,
        type=f"{DOMAIN}/register_device",
        device_id=DEVICE_A,
        name="Paolo",
        platform="android",
        app_version="0.1.0",
        relay_token="token",
        encryption_key=new_key(),
        plan="free",
        hardware=HARDWARE,
    )
    assert response["success"]
    devices = (await _cmd(client, type=f"{DOMAIN}/devices/list"))["result"]
    assert devices[0]["hardware"] == HARDWARE


async def test_favorites_saved(
    hass: HomeAssistant, setup_integration, hass_ws_client
) -> None:
    """Favourites are saved for the installation."""
    client = await hass_ws_client(hass)
    assert (await _cmd(client, type=f"{DOMAIN}/designer/favorites/get"))["result"] == []
    saved = await _cmd(
        client, type=f"{DOMAIN}/designer/favorites/save", favorites=["iphone_se"]
    )
    assert saved["result"] == ["iphone_se"]
    assert (await _cmd(client, type=f"{DOMAIN}/designer/favorites/get"))["result"] == [
        "iphone_se"
    ]


async def test_favorites_admin_only(
    hass: HomeAssistant, setup_integration, hass_ws_client, hass_read_only_access_token
) -> None:
    """Users who are not admins cannot read or change them."""
    client = await hass_ws_client(hass, hass_read_only_access_token)
    response = await _cmd(client, type=f"{DOMAIN}/designer/favorites/get")
    assert response["error"]["code"] == "unauthorized"
