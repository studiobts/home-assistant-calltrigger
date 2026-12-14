// Recent calls (kept in memory by the integration until restart).

import { LitElement, css, html, nothing } from "lit";
import { api } from "../api";
import { iconButton } from "../components/fields";
import { timingDetails, timingStyles } from "../components/timing";
import { sharedStyles } from "../styles";
import type { CallDefinition, CallRecord, Device, HomeAssistant } from "../types";
import { formatDate } from "../utils";
import { showError } from "./events";

const STATE_ICONS: Record<string, string> = {
  ringing: "mdi:phone-ring",
  answered: "mdi:phone-in-talk",
  ended: "mdi:phone-hangup",
  declined: "mdi:phone-remove",
  missed: "mdi:phone-missed",
  cancelled: "mdi:phone-cancel",
};

export class CbHistoryView extends LitElement {
  static override properties = {
    hass: { attribute: false },
    definitions: { attribute: false },
    devices: { attribute: false },
    _calls: { state: true },
  };

  declare hass: HomeAssistant;
  declare definitions: CallDefinition[];
  declare devices: Device[];
  declare _calls: CallRecord[];

  constructor() {
    super();
    this._calls = [];
  }

  override connectedCallback(): void {
    super.connectedCallback();
    void this._load();
  }

  private async _load(): Promise<void> {
    try {
      this._calls = await api.history(this.hass);
    } catch (err) {
      showError(err);
    }
  }

  private _definitionName(id: string): string {
    return this.definitions.find((d) => d.id === id)?.name ?? id;
  }

  private _deviceName(id: string | null): string {
    return (id && this.devices.find((d) => d.id === id)?.name) || "—";
  }

  protected override render() {
    return html`
      <div class="stack">
        <div class="spread">
          <h2>History</h2>
          ${iconButton("mdi:refresh", "Refresh", () => void this._load())}
        </div>
        <p class="hint">Recent calls since the last Home Assistant restart.</p>
        ${this._calls.length === 0
          ? html`<div class="card muted">No calls yet.</div>`
          : html`
              <div class="card list">
                ${this._calls.map(
                  (call) => html`
                    <div class="entry">
                      <div class="head">
                        <ha-icon icon=${STATE_ICONS[call.state] ?? "mdi:phone"}></ha-icon>
                        <div class="info">
                          <div>${this._definitionName(call.definition_id)}</div>
                          <div class="muted">
                            ${formatDate(call.started_at)} · ${call.state} · answered by
                            ${this._deviceName(call.answered_by)}
                          </div>
                        </div>
                      </div>
                      ${call.timing ? timingDetails(call.timing, (id) => this._deviceName(id)) : nothing}
                    </div>
                  `,
                )}
              </div>
            `}
      </div>
    `;
  }

  static override styles = [
    sharedStyles,
    timingStyles,
    css`
      .list {
        padding: 0;
      }

      .entry {
        display: flex;
        flex-direction: column;
        gap: 8px;
        padding: 12px 16px;
        border-bottom: 1px solid var(--divider-color);
      }

      .head {
        display: flex;
        align-items: center;
        gap: 12px;
      }

      .entry:last-child {
        border-bottom: none;
      }
    `,
  ];
}

customElements.define("cb-history-view", CbHistoryView);
