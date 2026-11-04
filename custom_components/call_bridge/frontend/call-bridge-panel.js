// Temporary panel: proves the panel is served and the admin API works.
// It will be replaced by the Lit/TypeScript build of the real panel.

class CallBridgePanel extends HTMLElement {
  set hass(hass) {
    const firstSet = !this._hass;
    this._hass = hass;
    if (firstSet) this.load();
  }

  async load() {
    const [info, definitions, devices] = await Promise.all([
      this._hass.callWS({ type: "call_bridge/info" }),
      this._hass.callWS({ type: "call_bridge/definitions/list" }),
      this._hass.callWS({ type: "call_bridge/devices/list" }),
    ]);
    this.innerHTML = `
      <div style="padding: 24px; font-family: var(--paper-font-body1_-_font-family, sans-serif); color: var(--primary-text-color);">
        <h1>Call Bridge</h1>
        <p>The configuration panel is under construction.</p>
        <ul>
          <li>Protocol version: ${info.protocol_version}</li>
          <li>Config version: ${info.config_version}</li>
          <li>Calls: ${definitions.length}</li>
          <li>Devices: ${devices.length}</li>
        </ul>
      </div>`;
  }
}

customElements.define("call-bridge-panel", CallBridgePanel);
