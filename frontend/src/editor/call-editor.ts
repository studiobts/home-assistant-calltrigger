// Call editor, as a wizard.
// - New call: steps in order; "Next" is allowed only when the step is valid.
// - Existing call: every step can be opened; "Save" checks all the steps and
//   opens the first one with problems.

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
import "./sections/summary-section";
import { validateStep, type StepId } from "./validation";

const STEPS: readonly (readonly [StepId, string])[] = [
  ["general", "Call"],
  ["activation", "Activation"],
  ["recipients", "Recipients & ring"],
  ["data", "Data"],
  ["actions", "Actions"],
  ["screens", "Screens"],
  ["summary", "Summary"],
];

export class CbCallEditor extends LitElement {
  static override properties = {
    hass: { attribute: false },
    definition: { attribute: false },
    definitions: { attribute: false },
    devices: { attribute: false },
    users: { attribute: false },
    isNew: { type: Boolean },
    _draft: { state: true },
    _step: { state: true },
    _reached: { state: true },
    _problems: { state: true },
    _dirty: { state: true },
    _busy: { state: true },
    _error: { state: true },
  };

  declare hass: HomeAssistant;
  declare definition: CallDefinition;
  declare definitions: CallDefinition[];
  declare devices: Device[];
  declare users: HaUser[];
  declare isNew: boolean;
  /** Working copy, edited by the steps and saved at the end. */
  declare _draft: CallDefinition;
  declare _step: number;
  /** Furthest step reached by a new call (steps after it are locked). */
  declare _reached: number;
  /** Problems found by the last check, per step. */
  declare _problems: Partial<Record<StepId, string[]>>;
  declare _dirty: boolean;
  declare _busy: boolean;
  declare _error: string | undefined;

  constructor() {
    super();
    this._step = 0;
    this._reached = 0;
    this._problems = {};
    this._dirty = false;
    this._busy = false;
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
      this._step = 0;
      this._reached = this.isNew ? 0 : STEPS.length - 1;
      this._problems = {};
    }
  }

  private _onChange(e: CustomEvent<CallDefinition>): void {
    this._draft = e.detail;
    this._dirty = true;
    this._error = undefined;
    // Problems are checked again when the user moves on.
    const step = STEPS[this._step][0];
    if (this._problems[step]) this._problems = { ...this._problems, [step]: undefined };
  }

  /** Check one step; store and return its problems. */
  private async _check(index: number): Promise<string[]> {
    const step = STEPS[index][0];
    const problems = await validateStep(step, this.hass, this._draft, this.definitions, this.isNew);
    this._problems = { ...this._problems, [step]: problems.length ? problems : undefined };
    return problems;
  }

  private async _run(task: () => Promise<void>): Promise<void> {
    this._busy = true;
    try {
      await task();
    } catch (err) {
      this._error = (err as { message?: string }).message ?? String(err);
    } finally {
      this._busy = false;
    }
  }

  private _next(): Promise<void> {
    return this._run(async () => {
      if ((await this._check(this._step)).length) return;
      this._step += 1;
      this._reached = Math.max(this._reached, this._step);
    });
  }

  private _goTo(index: number): void {
    if (index <= this._reached) this._step = index;
  }

  private _save(): Promise<void> {
    return this._run(async () => {
      for (let i = 0; i < STEPS.length; i++) {
        if ((await this._check(i)).length) {
          this._step = i;
          return;
        }
      }
      // Home Assistant validates again what it has to run.
      await api.saveDefinition(this.hass, this._draft);
      this._close();
    });
  }

  private _cancel(): void {
    if (!this._dirty || confirm("Discard the changes?")) this._close();
  }

  private _close(): void {
    this.dispatchEvent(new CustomEvent("cb-close", { bubbles: true, composed: true }));
  }

  protected override render() {
    const type = CALL_TYPES[this._draft.type];
    const [step] = STEPS[this._step];
    const problems = this._problems[step];
    const last = this._step === STEPS.length - 1;
    return html`
      <div class="stack" @cb-definition-changed=${this._onChange}>
        <div class="spread header">
          <div class="title">
            <ha-icon icon=${type?.icon ?? "mdi:phone-ring"}></ha-icon>
            <h2>${this.isNew ? "New call" : this._draft.name}</h2>
          </div>
          <div class="row">
            <button @click=${this._cancel}>Cancel</button>
            ${this.isNew ? "" : html`<button class="primary" ?disabled=${this._busy} @click=${this._save}>Save</button>`}
          </div>
        </div>

        <ol class="steps">
          ${STEPS.map(
            ([id, label], index) => html`
              <li>
                <button
                  class="step ${index === this._step ? "current" : ""} ${this._problems[id] ? "invalid" : ""}"
                  ?disabled=${index > this._reached}
                  @click=${() => this._goTo(index)}
                >
                  <span class="number">${index + 1}</span>${label}
                </button>
              </li>
            `,
          )}
        </ol>

        ${this._error ? html`<div class="card error">${this._error}</div>` : ""}
        ${problems
          ? html`<div class="card problems">
              <strong>Fix these before going on:</strong>
              <ul>
                ${problems.map((problem) => html`<li>${problem}</li>`)}
              </ul>
            </div>`
          : ""}

        <div class="card">${this._renderStep(step)}</div>

        <div class="spread">
          <button ?disabled=${this._step === 0} @click=${() => (this._step -= 1)}>
            <ha-icon icon="mdi:arrow-left"></ha-icon>Back
          </button>
          ${last
            ? html`<button class="primary" ?disabled=${this._busy} @click=${this._save}>Save</button>`
            : html`<button class="primary" ?disabled=${this._busy} @click=${this._next}>
                Next<ha-icon icon="mdi:arrow-right"></ha-icon>
              </button>`}
        </div>
      </div>
    `;
  }

  private _renderStep(step: StepId) {
    const d = this._draft;
    switch (step) {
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
      case "summary":
        return html`<cb-summary-section .hass=${this.hass} .definition=${d} .devices=${this.devices} .users=${this.users}></cb-summary-section>`;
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

      .steps {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        margin: 0;
        padding: 0;
        list-style: none;
      }

      .step {
        border-radius: 16px;
      }

      .step .number {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 20px;
        height: 20px;
        border-radius: 50%;
        background: var(--divider-color);
        font-size: 12px;
      }

      .step.current {
        border-color: var(--primary-color);
        color: var(--primary-color);
      }

      .step.current .number {
        background: var(--primary-color);
        color: var(--text-primary-color, #fff);
      }

      .step.invalid {
        border-color: var(--error-color);
        color: var(--error-color);
      }

      .error {
        color: var(--error-color);
      }

      .problems {
        border-color: var(--error-color);
      }

      .problems ul {
        margin: 8px 0 0;
        padding-left: 20px;
      }
    `,
  ];
}

customElements.define("cb-call-editor", CbCallEditor);
