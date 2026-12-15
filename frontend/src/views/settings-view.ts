// Settings of the whole installation, sent to every phone with its config
// (the app shows them read-only).

import { LitElement, css, html, nothing } from "lit";
import { api } from "../api";
import { form, options, type FormData } from "../components/form";
import { sharedStyles } from "../styles";
import type { HistorySettings, HomeAssistant, Settings } from "../types";
import { showError } from "./events";

const DEFAULT_WEBRTC_PORT = 18555;

const MS = { number: { min: 0, max: 60000, step: 100, mode: "box", unit_of_measurement: "ms" } };

const HLS_LABELS = {
  hls_buffer_ms: "Buffer before playing",
  hls_live_offset_ms: "Distance from live",
};

const HLS_HELPERS = {
  hls_buffer_ms:
    "Video the HLS player collects before showing it. Empty: the player default (2500 ms). Lower starts sooner, but may stutter on mobile networks.",
  hls_live_offset_ms: "How far behind real time the HLS player stays. Empty: the value of the stream.",
};

const PORT_LABELS = {
  enabled: "WebRTC through an open port",
  host: "Public address",
  port: "External TCP port",
};

const PORT_HELPERS = {
  enabled:
    "Lets phones away from home use WebRTC (lowest delay) by reaching the go2rtc of Home Assistant directly. Requires forwarding a TCP port of the router to port 18555 of Home Assistant.",
  host: "Empty: the address the phone uses to reach Home Assistant.",
  port: `The port open on the router (default ${DEFAULT_WEBRTC_PORT}; it may differ with a destination NAT).`,
};

const HISTORY_LABELS = {
  enabled: "Keep the call history",
  limit: "Limit",
  max_calls: "Calls to keep",
  max_days: "Days to keep",
};

const HISTORY_HELPERS = {
  enabled:
    "CallTrigger saves every call (with its latency, when traced) and History shows them after a restart. Turning it off deletes the saved calls: History then shows the calls since the last restart.",
};

const LIMITS = [
  ["calls", "Number of calls"],
  ["days", "Age in days"],
] as const;

/** Empty number fields arrive as undefined: stored as null (player default). */
const msValue = (value: unknown): number | null => (typeof value === "number" ? value : null);

export class CbSettingsView extends LitElement {
  static override properties = {
    hass: { attribute: false },
    _settings: { state: true },
    _saved: { state: true },
    _saving: { state: true },
  };

  declare hass: HomeAssistant;
  declare _settings: Settings | undefined;
  /** Last saved settings, to tell whether there is something to save. */
  declare _saved: string | undefined;
  declare _saving: boolean;

  override connectedCallback(): void {
    super.connectedCallback();
    void this._load();
  }

  private async _load(): Promise<void> {
    try {
      this._settings = await api.getSettings(this.hass);
      this._saved = JSON.stringify(this._settings);
    } catch (err) {
      showError(err);
    }
  }

  private async _save(): Promise<void> {
    this._saving = true;
    try {
      this._settings = await api.saveSettings(this.hass, this._settings!);
      this._saved = JSON.stringify(this._settings);
    } catch (err) {
      showError(err);
    } finally {
      this._saving = false;
    }
  }

  private _onHls(v: FormData): void {
    const stream = this._settings!.stream;
    this._settings = {
      ...this._settings!,
      stream: { ...stream, hls_buffer_ms: msValue(v.hls_buffer_ms), hls_live_offset_ms: msValue(v.hls_live_offset_ms) },
    };
  }

  private _onHistory(v: FormData): void {
    const history = this._settings!.history;
    const count = (value: unknown, fallback: number) => (typeof value === "number" && value >= 1 ? value : fallback);
    this._settings = {
      ...this._settings!,
      history: {
        enabled: !!v.enabled,
        limit: v.limit === "days" ? "days" : "calls",
        max_calls: count(v.max_calls, history.max_calls),
        max_days: count(v.max_days, history.max_days),
      } satisfies HistorySettings,
    };
  }

  private _onPort(v: FormData): void {
    const stream = this._settings!.stream;
    this._settings = {
      ...this._settings!,
      stream: {
        ...stream,
        webrtc_port: {
          enabled: !!v.enabled,
          host: (v.host ?? "").trim(),
          port: typeof v.port === "number" ? v.port : DEFAULT_WEBRTC_PORT,
        },
      },
    };
  }

  protected override render() {
    const settings = this._settings;
    if (!settings) return nothing;
    const { stream } = settings;
    const port = stream.webrtc_port;
    return html`
      <div class="stack">
        <h2>Settings</h2>
        <p class="hint">Valid for every phone, which receives them with its configuration.</p>

        <div class="card stack">
          <h3>HLS stream</h3>
          <p class="hint">
            Used when WebRTC is not available, typically away from home. WebRTC, used at home, has no start buffer:
            these values do not slow it down.
          </p>
          ${form(
            this.hass,
            [
              { name: "hls_buffer_ms", selector: MS },
              { name: "hls_live_offset_ms", selector: MS },
            ],
            { hls_buffer_ms: stream.hls_buffer_ms ?? undefined, hls_live_offset_ms: stream.hls_live_offset_ms ?? undefined },
            HLS_LABELS,
            (v) => this._onHls(v),
            HLS_HELPERS,
          )}
        </div>

        <div class="card stack">
          <h3>WebRTC away from home</h3>
          <p class="hint">
            Optional. Opening a port of the router exposes the WebRTC server of Home Assistant to the internet (the video
            is encrypted and a session starts only through an authenticated Home Assistant connection). Without it, away
            from home the phones use HLS, with a few seconds of delay.
          </p>
          ${form(
            this.hass,
            [
              { name: "enabled", selector: { boolean: {} } },
              { name: "host", selector: { text: {} }, disabled: !port.enabled },
              {
                name: "port",
                required: true,
                selector: { number: { min: 1, max: 65535, mode: "box" } },
                disabled: !port.enabled,
              },
            ],
            port,
            PORT_LABELS,
            (v) => this._onPort(v),
            PORT_HELPERS,
          )}
        </div>

        <div class="card stack">
          <h3>Diagnostics</h3>
          ${form(
            this.hass,
            [{ name: "trace_latency", selector: { boolean: {} } }],
            settings.diagnostics,
            { trace_latency: "Trace call latency" },
            (v) => (this._settings = { ...settings, diagnostics: { trace_latency: !!v.trace_latency } }),
            {
              trace_latency:
                "Every call records how long each step takes, from the trigger to the phone ringing: shown in History, in the diagnostics file and in the calltrigger_call_timing event. Not sent to the phones.",
            },
          )}
        </div>

        <div class="card stack">
          <h3>History</h3>
          <p class="hint">
            The calls are always in the Home Assistant logbook, kept as long as the recorder keeps its data.
          </p>
          ${form(
            this.hass,
            [
              { name: "enabled", selector: { boolean: {} } },
              ...(settings.history.enabled
                ? [
                    {
                      name: "limit",
                      required: true,
                      selector: { select: { mode: "dropdown", options: options(LIMITS) } },
                    },
                    settings.history.limit === "days"
                      ? {
                          name: "max_days",
                          required: true,
                          selector: { number: { min: 1, max: 3650, mode: "box", unit_of_measurement: "days" } },
                        }
                      : {
                          name: "max_calls",
                          required: true,
                          selector: { number: { min: 1, max: 10000, mode: "box" } },
                        },
                  ]
                : []),
            ],
            settings.history,
            HISTORY_LABELS,
            (v) => this._onHistory(v),
            HISTORY_HELPERS,
          )}
        </div>

        <div class="row end">
          <button
            class="primary"
            ?disabled=${this._saving || JSON.stringify(settings) === this._saved}
            @click=${() => void this._save()}
          >
            Save
          </button>
        </div>
      </div>
    `;
  }

  static override styles = [
    sharedStyles,
    css`
      .end {
        justify-content: flex-end;
      }
    `,
  ];
}

customElements.define("cb-settings-view", CbSettingsView);
