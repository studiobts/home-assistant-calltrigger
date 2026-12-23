// List of call definitions, creation, quick actions.

import { LitElement, css, html, nothing } from "lit";
import { api } from "../api";
import { iconButton } from "../components/fields";
import { form } from "../components/form";
import { FREE_CALLS } from "../plans";
import { recipientsWarning } from "../editor/recipients.ts";
import { missingScripts } from "../editor/validation";
import { blankDefinition } from "../presets";
import { sharedStyles } from "../styles";
import type { CallDefinition, Device, HomeAssistant } from "../types";
import { clone, uniqueId } from "../utils";
import { changed, showError } from "./events";

export class CbCallsView extends LitElement {
  static override properties = {
    hass: { attribute: false },
    definitions: { attribute: false },
    devices: { attribute: false },
    _testing: { state: true },
    _testDevice: { state: true },
  };

  declare hass: HomeAssistant;
  declare definitions: CallDefinition[];
  declare devices: Device[];
  /** Definition whose test call form is open. */
  declare _testing: string | undefined;
  declare _testDevice: string | undefined;

  private _ids(): string[] {
    return this.definitions.map((d) => d.id);
  }

  private _edit(definition: CallDefinition, isNew: boolean): void {
    this.dispatchEvent(
      new CustomEvent("cb-edit", { detail: { definition, isNew }, bubbles: true, composed: true }),
    );
  }

  private _create(): void {
    this._edit(blankDefinition(uniqueId("call", this._ids())), true);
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
    const alert = (text: string) => html`<div class="missing" role="alert">
      <ha-icon icon="mdi:alert"></ha-icon>${text}
    </div>`;
    const warningOf = (definition: CallDefinition) => {
      const warning = recipientsWarning(definition, this.devices);
      return warning ? alert(warning) : nothing;
    };
    const activeDevices = this.devices.filter((d) => d.has_access);
    return html`
      <div class="stack">
        <div class="spread">
          <h2>Calls</h2>
          <button class="primary" @click=${this._create}>
            <ha-icon icon="mdi:plus"></ha-icon>New call
          </button>
        </div>

        ${this.definitions.length > FREE_CALLS && activeDevices.some((d) => d.plan === "free")
          ? html`<div class="card muted">
              Free phones receive only the first ${FREE_CALLS} calls they see with their design: the others ring
              with the basic screen. Pro phones receive every call.
            </div>`
          : nothing}
        ${this.definitions.length === 0
          ? html`<div class="card muted">No calls yet. Create the first one with "New call".</div>`
          : this.definitions.map(
              (definition) => html`
                <div class="card call ${definition.enabled ? "" : "disabled"}">
                  <ha-icon class="type-icon" icon="mdi:phone-ring"></ha-icon>
                  <div class="info">
                    <div class="name">${definition.name}</div>
                    <div class="muted">
                      ${definition.triggers.length} trigger(s) ·
                      <code>${definition.id}</code>
                    </div>
                    ${missingScripts(this.hass, definition).map((script) =>
                      alert(`The script ${script} of a button does not exist anymore.`),
                    )}
                    ${warningOf(definition)}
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
      .missing {
        display: flex;
        align-items: center;
        gap: 4px;
        color: var(--error-color, #db4437);
        font-size: 12px;
        --mdc-icon-size: 16px;
      }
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
