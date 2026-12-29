// Root element of the CallTrigger panel: header, tabs and data loading.
// The views below receive the loaded data and fire `cb-changed` after any
// change, so the panel reloads from Home Assistant (the single source of truth).

import { LitElement, css, html, nothing } from "lit";
import { api } from "./api";
import "./editor/call-editor";
import { applyHomeAssistantFixes } from "./ha-fixes";
import { sharedStyles } from "./styles";
import type { CallDefinition, Device, HaUser, HomeAssistant, PanelInfo } from "./types";
import "./views/calls-view";
import "./views/devices-view";
import "./views/history-view";
import "./views/settings-view";

type Tab = "calls" | "devices" | "history" | "settings";

applyHomeAssistantFixes();

const TABS: readonly (readonly [Tab, string, string])[] = [
  ["calls", "Calls", "mdi:phone-ring"],
  ["devices", "Devices", "mdi:cellphone"],
  ["history", "History", "mdi:history"],
  ["settings", "Settings", "mdi:cog"],
];

export class CallTriggerPanel extends LitElement {
  static override properties = {
    hass: { attribute: false },
    narrow: { type: Boolean },
    panel: { attribute: false },
    _tab: { state: true },
    _editing: { state: true },
    _isNew: { state: true },
    _definitions: { state: true },
    _devices: { state: true },
    _users: { state: true },
    _pairings: { state: true },
    _error: { state: true },
  };

  declare hass: HomeAssistant;
  declare narrow: boolean;
  /** Set by Home Assistant; its config carries the integration version. */
  declare panel: PanelInfo | undefined;
  declare _tab: Tab;
  declare _editing: CallDefinition | undefined;
  declare _isNew: boolean;
  declare _definitions: CallDefinition[];
  declare _devices: Device[];
  declare _users: HaUser[];
  /** Device paired with each recently used pairing code. */
  declare _pairings: Record<string, string>;
  declare _error: string | undefined;

  private _loaded = false;
  private _unsubscribe?: Promise<() => void>;

  constructor() {
    super();
    this._tab = "calls";
    this._isNew = false;
    this._definitions = [];
    this._devices = [];
    this._users = [];
    this._pairings = {};
  }

  override connectedCallback(): void {
    super.connectedCallback();
    // Home Assistant keeps the panel for a while and attaches it again.
    if (this._loaded) this._subscribe();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    void this._unsubscribe?.then((unsubscribe) => unsubscribe()).catch(() => undefined);
    this._unsubscribe = undefined;
  }

  /** Show a phone as soon as it is paired. Also called back after a reconnection. */
  private _subscribe(): void {
    this._unsubscribe = api.subscribePairings(this.hass, (completed) => void this._paired(completed));
    this._unsubscribe.catch((err) => console.warn("CallTrigger: pairings not followed", err));
  }

  private async _paired(completed: Record<string, string>): Promise<void> {
    try {
      // Only the devices: a call may be open in the editor.
      this._devices = await api.listDevices(this.hass);
      this._pairings = completed;
    } catch (err) {
      this._error = (err as { message?: string }).message ?? String(err);
    }
  }

  protected override updated(): void {
    // `hass` arrives after the element is created: load once it is there.
    if (this.hass && !this._loaded) {
      this._loaded = true;
      // The automation editors used by the call editor (trigger picker,
      // buttons) take their strings from the Settings panel, which Home
      // Assistant loads only inside Settings.
      void this.hass.loadFragmentTranslation("config");
      void this._load();
      this._subscribe();
    }
  }

  private async _load(): Promise<void> {
    try {
      [this._definitions, this._devices, this._users] = await Promise.all([
        api.listDefinitions(this.hass),
        api.listDevices(this.hass),
        api.listUsers(this.hass),
      ]);
      this._error = undefined;
    } catch (err) {
      this._error = (err as { message?: string }).message ?? String(err);
    }
  }

  private _edit(e: CustomEvent<{ definition: CallDefinition; isNew: boolean }>): void {
    this._editing = e.detail.definition;
    this._isNew = e.detail.isNew;
  }

  private _closeEditor(): void {
    this._editing = undefined;
    void this._load();
  }

  protected override render() {
    return html`
      <div class="toolbar">
        <ha-menu-button .hass=${this.hass} .narrow=${this.narrow}></ha-menu-button>
        <div class="title">
          CallTrigger${this.panel?.config.version ? html`<span class="version">v${this.panel.config.version}</span>` : nothing}
        </div>
      </div>
      ${this._editing
        ? nothing
        : html`
            <nav class="tabs">
              ${TABS.map(
                ([tab, label, icon]) => html`
                  <button
                    class="tab ${this._tab === tab ? "selected" : ""}"
                    @click=${() => (this._tab = tab)}
                  >
                    <ha-icon icon=${icon}></ha-icon>${label}
                  </button>
                `,
              )}
            </nav>
          `}
      <main class=${this._editing ? "editing" : ""} @cb-changed=${() => this._load()}>
        ${this._error ? html`<div class="card error">${this._error}</div>` : nothing}
        ${this._renderContent()}
      </main>
    `;
  }

  private _renderContent() {
    if (this._editing) {
      return html`<cb-call-editor
        .hass=${this.hass}
        .definition=${this._editing}
        .isNew=${this._isNew}
        .definitions=${this._definitions}
        .devices=${this._devices}
        .users=${this._users}
        @cb-close=${this._closeEditor}
      ></cb-call-editor>`;
    }
    switch (this._tab) {
      case "calls":
        return html`<cb-calls-view
          .hass=${this.hass}
          .definitions=${this._definitions}
          .devices=${this._devices}
          @cb-edit=${this._edit}
        ></cb-calls-view>`;
      case "devices":
        return html`<cb-devices-view
          .hass=${this.hass}
          .devices=${this._devices}
          .users=${this._users}
          .definitions=${this._definitions}
          .pairings=${this._pairings}
        ></cb-devices-view>`;
      case "history":
        return html`<cb-history-view .hass=${this.hass} .devices=${this._devices}></cb-history-view>`;
      case "settings":
        return html`<cb-settings-view .hass=${this.hass}></cb-settings-view>`;
    }
  }

  static override styles = [
    sharedStyles,
    css`
      :host {
        display: block;
        min-height: 100vh;
        background: var(--primary-background-color);
      }

      .toolbar {
        display: flex;
        align-items: center;
        gap: 8px;
        height: var(--header-height, 56px);
        padding: 0 12px;
        background: var(--app-header-background-color, var(--primary-color));
        color: var(--app-header-text-color, var(--text-primary-color, #fff));
      }

      .title {
        display: flex;
        align-items: baseline;
        gap: 8px;
        font-size: 20px;
      }

      .version {
        font-size: 12px;
        opacity: 0.7;
      }

      .tabs {
        display: flex;
        gap: 4px;
        padding: 0 16px;
        border-bottom: 1px solid var(--divider-color);
        background: var(--app-header-background-color, var(--primary-color));
      }

      .tab {
        border: none;
        border-radius: 0;
        border-bottom: 2px solid transparent;
        padding: 12px 16px;
        color: var(--app-header-text-color, var(--text-primary-color, #fff));
        opacity: 0.8;
      }

      .tab:hover {
        background: transparent;
        opacity: 1;
      }

      .tab.selected {
        border-bottom-color: var(--app-header-text-color, #fff);
        opacity: 1;
      }

      main {
        max-width: 1000px;
        margin: 0 auto;
        padding: 16px;
      }

      /* The designer uses the whole width. */
      main.editing {
        max-width: 1800px;
      }

      .error {
        margin-bottom: 16px;
        color: var(--error-color);
      }
    `,
  ];
}

customElements.define("calltrigger-panel", CallTriggerPanel);
