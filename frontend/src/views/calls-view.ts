// List of call definitions, creation from a type, quick actions.

import { LitElement, css, html, nothing } from "lit";
import { api } from "../api";
import { iconButton } from "../components/fields";
import { form } from "../components/form";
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
    _testing: { state: true },
    _testDevice: { state: true },
  };

  declare hass: HomeAssistant;
  declare definitions: CallDefinition[];
  declare devices: Device[];
  declare _picking: boolean;
  /** Definition whose test call form is open. */
  declare _testing: string | undefined;
  declare _testDevice: string | undefined;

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
      this._testing = undefined;
    } catch (err) {
      showError(err);
    }
  }

  /** Inline form: choose the device that receives the test call. */
  private _renderTest(definition: CallDefinition, devices: Device[]) {
    return html`
      <div class="test">
        ${form(
          this.hass,
          [
            {
              name: "device_id",
              required: true,
              selector: { select: { mode: "dropdown", options: devices.map((d) => ({ value: d.id, label: d.name })) } },
            },
          ],
          { device_id: this._testDevice },
          { device_id: "Ring this device" },
          (v) => (this._testDevice = v.device_id),
        )}
        <div class="row">
          <button @click=${() => (this._testing = undefined)}>Cancel</button>
          <button class="primary" ?disabled=${!this._testDevice} @click=${() => this._test(definition, this._testDevice!)}>
            <ha-icon icon="mdi:phone-ring"></ha-icon>Ring
          </button>
        </div>
      </div>
    `;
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
                    ? iconButton("mdi:phone-outgoing", "Test call", () => {
                        this._testing = this._testing === definition.id ? undefined : definition.id;
                        this._testDevice = activeDevices[0].id;
                      })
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
                  ${this._testing === definition.id ? this._renderTest(definition, activeDevices) : nothing}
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

      .test {
        flex-basis: 100%;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
    `,
  ];
}

customElements.define("cb-calls-view", CbCallsView);
