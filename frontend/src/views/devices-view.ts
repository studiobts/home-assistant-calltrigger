// Paired phones: rename, revoke, delete.

import { LitElement, css, html, nothing } from "lit";
import { api } from "../api";
import { iconButton } from "../components/fields";
import { sharedStyles } from "../styles";
import type { CallDefinition, Device, HaUser, HomeAssistant } from "../types";
import { formatDate } from "../utils";
import { changed, showError } from "./events";

export class CbDevicesView extends LitElement {
  static override properties = {
    hass: { attribute: false },
    devices: { attribute: false },
    users: { attribute: false },
    definitions: { attribute: false },
  };

  declare hass: HomeAssistant;
  declare devices: Device[];
  declare users: HaUser[];
  declare definitions: CallDefinition[];

  private async _run(action: () => Promise<void>): Promise<void> {
    try {
      await action();
      changed(this);
    } catch (err) {
      showError(err);
    }
  }

  private _rename(device: Device): void {
    const name = prompt("Device name", device.name)?.trim();
    if (name && name !== device.name) {
      void this._run(() => api.renameDevice(this.hass, device.id, name));
    }
  }

  private _revoke(device: Device): void {
    if (confirm(`Revoke "${device.name}"? It will stop receiving calls.`)) {
      void this._run(() => api.revokeDevice(this.hass, device.id));
    }
  }

  private _delete(device: Device): void {
    if (confirm(`Delete "${device.name}"? The phone must be paired again to receive calls.`)) {
      void this._run(() => api.deleteDevice(this.hass, device.id));
    }
  }

  private _userName(userId: string): string {
    return this.users.find((u) => u.id === userId)?.name ?? userId;
  }

  protected override render() {
    return html`
      <div class="stack">
        <h2>Devices</h2>
        <p class="hint">
          Phones appear here after logging in to this Home Assistant from the Call Bridge app.
        </p>
        ${this.devices.length === 0
          ? html`<div class="card muted">No devices paired yet.</div>`
          : this.devices.map(
              (device) => html`
                <div class="card device ${device.revoked ? "revoked" : ""}">
                  <ha-icon icon=${device.platform === "ios" ? "mdi:apple-ios" : "mdi:android"}></ha-icon>
                  <div class="info">
                    <div class="name">
                      ${device.name}
                      ${device.revoked ? html`<span class="badge warn">revoked</span>` : nothing}
                      ${!device.revoked && !device.push_ready
                        ? html`<span class="badge warn" title="This phone cannot ring">no push</span>`
                        : nothing}
                      <span class="badge ${device.plan === "pro" ? "on" : ""}">${device.plan}</span>
                    </div>
                    <div class="muted">
                      ${this._userName(device.user_id)} · app ${device.app_version} · last seen
                      ${formatDate(device.last_seen)}
                    </div>
                  </div>
                  <div class="tools">
                  ${iconButton("mdi:pencil", "Rename", () => this._rename(device))}
                  ${device.revoked
                    ? nothing
                    : iconButton("mdi:cancel", "Revoke", () => this._revoke(device))}
                  ${iconButton("mdi:delete", "Delete", () => this._delete(device))}
                  </div>
                </div>
              `,
            )}
      </div>
    `;
  }

  static override styles = [
    sharedStyles,
    css`
      .device {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 12px;
      }

      .tools {
        display: flex;
        gap: 4px;
        margin-left: auto;
      }

      .device.revoked {
        opacity: 0.6;
      }

      .info {
        flex: 1 1 200px;
        min-width: 0;
      }

      .name {
        display: flex;
        align-items: center;
        gap: 8px;
        font-weight: 500;
      }
    `,
  ];
}

customElements.define("cb-devices-view", CbDevicesView);
