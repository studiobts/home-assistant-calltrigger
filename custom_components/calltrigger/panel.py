"""Sidebar panel used to configure calls, devices and screens."""

from __future__ import annotations

from pathlib import Path

from homeassistant.components import frontend, panel_custom
from homeassistant.components.http import StaticPathConfig
from homeassistant.core import HomeAssistant
from homeassistant.loader import async_get_integration

from .const import (
    DOMAIN,
    FRONTEND_STATIC_URL,
    PANEL_ELEMENT,
    PANEL_ICON,
    PANEL_TITLE,
    PANEL_URL_PATH,
)

FRONTEND_DIR = Path(__file__).parent / "frontend"
PANEL_FILE = "calltrigger-panel.js"


async def async_register_static_path(hass: HomeAssistant) -> None:
    """Serve the panel files. Static paths cannot be removed, so this runs once."""
    await hass.http.async_register_static_paths(
        [StaticPathConfig(FRONTEND_STATIC_URL, str(FRONTEND_DIR), cache_headers=False)]
    )


async def async_register_panel(hass: HomeAssistant) -> None:
    """Add the panel to the sidebar, visible to admins only."""
    integration = await async_get_integration(hass, DOMAIN)
    await panel_custom.async_register_panel(
        hass,
        frontend_url_path=PANEL_URL_PATH,
        webcomponent_name=PANEL_ELEMENT,
        sidebar_title=PANEL_TITLE,
        sidebar_icon=PANEL_ICON,
        # The version query string makes browsers load the new file after an update.
        module_url=f"{FRONTEND_STATIC_URL}/{PANEL_FILE}?v={integration.version}",
        require_admin=True,
        # Shown next to the panel title.
        config={"version": str(integration.version)},
    )


def async_remove_panel(hass: HomeAssistant) -> None:
    """Remove the panel from the sidebar."""
    frontend.async_remove_panel(hass, PANEL_URL_PATH, warn_if_unknown=False)
