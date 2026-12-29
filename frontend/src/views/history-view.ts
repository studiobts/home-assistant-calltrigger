// Call history: saved by the integration (Settings > History), or the calls
// since the last restart. The calls are also in the Home Assistant logbook.

import { LitElement, css, html, nothing } from "lit";
import { api } from "../api";
import { iconButton } from "../components/fields";
import { timingDetails, timingStyles } from "../components/timing";
import { sharedStyles } from "../styles";
import type { CallRecord, Device, HistorySettings, HomeAssistant } from "../types";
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
    devices: { attribute: false },
    _calls: { state: true },
    _settings: { state: true },
  };

  declare hass: HomeAssistant;
  declare devices: Device[];
  declare _calls: CallRecord[];
  declare _settings: HistorySettings | undefined;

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
      const [calls, settings] = await Promise.all([api.history(this.hass), api.getSettings(this.hass)]);
      this._calls = calls;
      this._settings = settings.history;
    } catch (err) {
      showError(err);
    }
  }

  private _deviceName(id: string | null): string {
    return (id && this.devices.find((d) => d.id === id)?.name) || "—";
  }

  /** What each phone replied to a call with a single screen. */
  private _feedback(call: CallRecord) {
    const replies = Object.entries(call.feedback ?? {});
    if (!replies.length) return nothing;
    return html`<ul class="feedback">
      ${replies.map(([id, r]) => html`<li>${r.name} (${this._deviceName(id)}): ${r.feedback}</li>`)}
    </ul>`;
  }

  private _hint(settings: HistorySettings) {
    const kept = !settings.enabled
      ? "Calls since the last Home Assistant restart (the history is off in Settings)."
      : settings.limit === "days"
        ? `Calls of the last ${settings.max_days} days.`
        : `The last ${settings.max_calls} calls.`;
    return html`${kept} Every call is also in the <a href="/logbook">Home Assistant logbook</a>.`;
  }

  protected override render() {
    return html`
      <div class="stack">
        <div class="spread">
          <h2>History</h2>
          ${iconButton("mdi:refresh", "Refresh", () => void this._load())}
        </div>
        ${this._settings ? html`<p class="hint">${this._hint(this._settings)}</p>` : nothing}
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
                          <div>${call.definition_name}</div>
                          <div class="muted">
                            ${formatDate(call.started_at)} · ${call.state} · answered by
                            ${call.answered_by_name ?? this._deviceName(call.answered_by)}
                          </div>
                        </div>
                      </div>
                      ${this._feedback(call)}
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

      .feedback {
        margin: 0;
        padding-left: 52px;
        color: var(--secondary-text-color);
      }

      .entry:last-child {
        border-bottom: none;
      }
    `,
  ];
}

customElements.define("cb-history-view", CbHistoryView);
