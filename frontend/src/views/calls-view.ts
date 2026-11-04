// List of call definitions, creation from a type, quick actions.

import { LitElement, css, html, nothing } from "lit";
import { api } from "../api";
import { iconButton } from "../components/fields";
import { CALL_TYPES } from "../presets";
import { newDefinition } from "../presets";
import { sharedStyles } from "../styles";
import type { CallDefinition, CallType, Device, HomeAssistant } from "../types";
import { clone, slugify, uniqueId } from "../utils";
import { changed, showError } from "./events";

export class CbCallsView extends LitElement {
  static override properties = {
    hass: { attribute: false },
    definitions: { attribute: false },
    devices: { attribute: false },
    _picking: { state: true },
  };

  declare hass: HomeAssistant;
  declare definitions: CallDefinition[];
  declare devices: Device[];
  declare _picking: boolean;

  constructor() {
    super();
    this._picking = false;
  }

  private _ids(): string[] {
    return this.definitions.map((d) => d.id);
  }

  private _edit(definition: CallDefinition, isNew: boolean): void {
    this.dispatchEvent(
      new CustomEvent("cb-edit", { detail: { definition, isNew }, bubbles: true, composed: true }),
    );
  }

  private _create(type: CallType): void {
    this._picking = false;
    const id = uniqueId(slugify(CALL_TYPES[type].label), this._ids());
    this._edit(newDefinition(type, id), true);
  }

  private _duplicate(definition: CallDefinition): void {
    const copy = clone(definition);
    copy.id = uniqueId(`${definition.id}_copy`, this._ids());
    copy.name = `${definition.name} (copy)`;
    this._edit(copy, true);
  }

  private async _toggle(definition: CallDefinition): Promise<void> {
    try {
      await api.saveDefinition(this.hass, { ...definition, enabled: !definition.enabled });
      changed(this);
    } catch (err) {
      showError(err);
    }
  }

  private async _delete(definition: CallDefinition): Promise<void> {
    if (!confirm(`Delete the call "${definition.name}"?`)) return;
    try {
      await api.deleteDefinition(this.hass, definition.id);
      changed(this);
    } catch (err) {
      showError(err);
    }
  }

  private async _test(definition: CallDefinition, deviceId: string): Promise<void> {
    try {
      await api.testCall(this.hass, deviceId, definition.id);
    } catch (err) {
      showError(err);
    }
  }

  protected override render() {
    const activeDevices = this.devices.filter((d) => !d.revoked);
    return html`
      <div class="stack">
        <div class="spread">
          <h2>Calls</h2>
          <button class="primary" @click=${() => (this._picking = !this._picking)}>
            <ha-icon icon="mdi:plus"></ha-icon>New call
          </button>
        </div>

        ${this._picking
          ? html`
              <div class="card stack">
                <h3>Choose a type</h3>
                <p class="hint">The type fills in a starting configuration; everything stays editable.</p>
                <div class="types">
                  ${(Object.keys(CALL_TYPES) as CallType[]).map(
                    (type) => html`
                      <button class="type" @click=${() => this._create(type)}>
                        <ha-icon icon=${CALL_TYPES[type].icon}></ha-icon>
                        ${CALL_TYPES[type].label}
                      </button>
                    `,
                  )}
                </div>
              </div>
            `
          : nothing}

        ${this.definitions.length === 0
          ? html`<div class="card muted">No calls yet. Create the first one with "New call".</div>`
          : this.definitions.map(
              (definition) => html`
                <div class="card call ${definition.enabled ? "" : "disabled"}">
                  <ha-icon class="type-icon" icon=${CALL_TYPES[definition.type]?.icon ?? "mdi:phone-ring"}></ha-icon>
                  <div class="info">
                    <div class="name">${definition.name}</div>
                    <div class="muted">
                      ${CALL_TYPES[definition.type]?.label ?? definition.type} ·
                      ${definition.triggers.length} trigger(s) ·
                      <code>${definition.id}</code>
                    </div>
                  </div>
                  <div class="tools">
                  <span class="badge ${definition.priority === "critical" ? "warn" : ""}">
                    ${definition.priority}
                  </span>
                  ${activeDevices.length
                    ? html`
                        <select
                          title="Test call"
                          @change=${(e: Event) => {
                            const select = e.target as HTMLSelectElement;
                            if (select.value) void this._test(definition, select.value);
                            select.value = "";
                          }}
                        >
                          <option value="">Test on…</option>
                          ${activeDevices.map((d) => html`<option value=${d.id}>${d.name}</option>`)}
                        </select>
                      `
                    : nothing}
                  ${iconButton(
                    definition.enabled ? "mdi:toggle-switch" : "mdi:toggle-switch-off-outline",
                    definition.enabled ? "Disable" : "Enable",
                    () => void this._toggle(definition),
                  )}
                  ${iconButton("mdi:pencil", "Edit", () => this._edit(clone(definition), false))}
                  ${iconButton("mdi:content-copy", "Duplicate", () => this._duplicate(definition))}
                  ${iconButton("mdi:delete", "Delete", () => void this._delete(definition))}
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
      .types {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
        gap: 8px;
      }

      .type {
        justify-content: flex-start;
        border-radius: 8px;
        padding: 10px 12px;
      }

      .call {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 12px;
      }

      .tools {
        display: flex;
        align-items: center;
        gap: 4px;
        margin-left: auto;
      }

      .call.disabled {
        opacity: 0.6;
      }

      .type-icon {
        --mdc-icon-size: 28px;
        color: var(--primary-color);
      }

      .info {
        flex: 1 1 200px;
        min-width: 0;
      }

      .name {
        font-weight: 500;
      }

      .call select {
        width: auto;
      }
    `,
  ];
}

customElements.define("cb-calls-view", CbCallsView);
