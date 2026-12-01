// Call editor: holds the definition being edited and saves it.

import { LitElement, css, html, type PropertyValues } from "lit";
import { api } from "../api";
import { CALL_TYPES } from "../presets";
import { sharedStyles } from "../styles";
import type { CallDefinition, Device, HaUser, HomeAssistant } from "../types";
import "./sections/actions-section";
import "./sections/activation-section";
import "./sections/data-section";
import "./sections/general-section";
import "./sections/recipients-section";
import "./sections/screens-section";

type Section = "general" | "activation" | "recipients" | "data" | "actions" | "screens";

const SECTIONS: readonly (readonly [Section, string])[] = [
  ["general", "General"],
  ["activation", "Activation"],
  ["recipients", "Recipients & ring"],
  ["data", "Data"],
  ["actions", "Actions"],
  ["screens", "Screens"],
];

const ID_PATTERN = /^[a-z0-9_]+$/;

export class CbCallEditor extends LitElement {
  static override properties = {
    hass: { attribute: false },
    definition: { attribute: false },
    definitions: { attribute: false },
    devices: { attribute: false },
    users: { attribute: false },
    isNew: { type: Boolean },
    _draft: { state: true },
    _section: { state: true },
    _dirty: { state: true },
    _saving: { state: true },
    _error: { state: true },
  };

  declare hass: HomeAssistant;
  declare definition: CallDefinition;
  declare definitions: CallDefinition[];
  declare devices: Device[];
  declare users: HaUser[];
  declare isNew: boolean;
  /** Working copy, edited by the sections and saved on "Save". */
  declare _draft: CallDefinition;
  declare _section: Section;
  declare _dirty: boolean;
  declare _saving: boolean;
  declare _error: string | undefined;

  constructor() {
    super();
    this._section = "general";
    this._dirty = false;
    this._saving = false;
  }

  /**
   * `definition` is the call opened for editing. The panel sets it again at
   * every re-render (every Home Assistant state change), so the edits live
   * in `_draft`, reset only when a different call is opened.
   */
  protected override willUpdate(changed: PropertyValues<this>): void {
    if (changed.has("definition") && changed.get("definition") !== this.definition) {
      this._draft = this.definition;
      this._dirty = false;
    }
  }

  private _onChange(e: CustomEvent<CallDefinition>): void {
    this._draft = e.detail;
    this._dirty = true;
    this._error = undefined;
  }

  /** Only the checks that protect identifiers; the rest is trusted. */
  private _validate(): string | undefined {
    const { id, name } = this._draft;
    if (!name.trim()) return "The call needs a name.";
    if (!ID_PATTERN.test(id)) return "The id may only contain lowercase letters, digits and _.";
    if (this.isNew && this.definitions.some((d) => d.id === id)) return `The id "${id}" is already used.`;
    return undefined;
  }

  private async _save(): Promise<void> {
    this._error = this._validate();
    if (this._error) return;
    this._saving = true;
    try {
      await api.saveDefinition(this.hass, this._draft);
      this._close();
    } catch (err) {
      this._error = (err as { message?: string }).message ?? String(err);
    } finally {
      this._saving = false;
    }
  }

  private _cancel(): void {
    if (!this._dirty || confirm("Discard the changes?")) this._close();
  }

  private _close(): void {
    this.dispatchEvent(new CustomEvent("cb-close", { bubbles: true, composed: true }));
  }

  protected override render() {
    const type = CALL_TYPES[this._draft.type];
    return html`
      <div class="stack" @cb-definition-changed=${this._onChange}>
        <div class="spread header">
          <div class="title">
            <ha-icon icon=${type?.icon ?? "mdi:phone-ring"}></ha-icon>
            <h2>${this.isNew ? "New call" : this._draft.name}</h2>
          </div>
          <div class="row">
            <button @click=${this._cancel}>Cancel</button>
            <button class="primary" ?disabled=${this._saving} @click=${this._save}>Save</button>
          </div>
        </div>
        ${this._error ? html`<div class="card error">${this._error}</div>` : ""}

        <nav class="sections">
          ${SECTIONS.map(
            ([section, label]) => html`
              <button
                class=${this._section === section ? "primary" : ""}
                @click=${() => (this._section = section)}
              >
                ${label}
              </button>
            `,
          )}
        </nav>

        <div class="card">${this._renderSection()}</div>
      </div>
    `;
  }

  private _renderSection() {
    const d = this._draft;
    switch (this._section) {
      case "general":
        return html`<cb-general-section .hass=${this.hass} .definition=${d} .devices=${this.devices} .users=${this.users} .isNew=${this.isNew}></cb-general-section>`;
      case "activation":
        return html`<cb-activation-section .hass=${this.hass} .definition=${d} .devices=${this.devices} .users=${this.users}></cb-activation-section>`;
      case "recipients":
        return html`<cb-recipients-section .hass=${this.hass} .definition=${d} .devices=${this.devices} .users=${this.users}></cb-recipients-section>`;
      case "data":
        return html`<cb-data-section .hass=${this.hass} .definition=${d} .devices=${this.devices} .users=${this.users}></cb-data-section>`;
      case "actions":
        return html`<cb-actions-section .hass=${this.hass} .definition=${d} .devices=${this.devices} .users=${this.users}></cb-actions-section>`;
      case "screens":
        return html`<cb-screens-section .hass=${this.hass} .definition=${d} .devices=${this.devices} .users=${this.users}></cb-screens-section>`;
    }
  }

  static override styles = [
    sharedStyles,
    css`
      .header {
        flex-wrap: wrap;
      }

      .title {
        display: flex;
        align-items: center;
        gap: 10px;
      }

      .title ha-icon {
        --mdc-icon-size: 28px;
        color: var(--primary-color);
      }

      .sections {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }

      .error {
        color: var(--error-color);
      }
    `,
  ];
}

customElements.define("cb-call-editor", CbCallEditor);
