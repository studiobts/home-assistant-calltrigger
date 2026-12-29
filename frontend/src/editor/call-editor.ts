// Call editor, as a wizard.
// - New call: steps in order (the Type step first); "Next" is allowed only
//   when the step is valid.
// - Existing call: every step can be opened; "Save" checks all the steps and
//   opens the first one with problems.

import { LitElement, css, html, type PropertyValues } from "lit";
import { api } from "../api";
import { savedForm } from "../designer/blocks.ts";
import "../designer/designer";
import type { PhoneModel } from "../designer/devices/devices.ts";
import { defaultPhone, resolvePhone } from "../designer/phone-picker";
import { applyType, CALL_TYPES, type CallType } from "../presets";
import { sharedStyles } from "../styles";
import type { CallDefinition, Device, HaUser, HomeAssistant } from "../types";
import { slugify, uniqueId } from "../utils";
import "./sections/activation-section";
import "./sections/general-section";
import "./sections/recipients-section";
import "./sections/summary-section";
import "./sections/type-section";
import { validateStep, type StepId } from "./validation";

const ALL_STEPS: readonly (readonly [StepId, string])[] = [
  ["type", "Type"],
  ["general", "Call"],
  ["activation", "Activation"],
  ["recipients", "Recipients & ring"],
  ["design", "Design"],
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
    _type: { state: true },
    _phone: { state: true },
    _model: { state: true },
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
  /** Type picked for a new call (not saved). */
  declare _type: CallType | undefined;
  /** Phone of the previews (designer and summary). */
  declare _phone: string;
  declare _model: PhoneModel;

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
      this._reached = this.isNew ? 0 : this._steps.length - 1;
      this._problems = {};
      this._type = undefined;
    }
    if (!this._phone && this.devices) {
      this._phone = defaultPhone(this.devices);
      this._model = resolvePhone(this._phone, this.devices, []);
    }
  }

  /** The Type step exists only while creating a call. */
  private get _steps(): readonly (readonly [StepId, string])[] {
    return this.isNew ? ALL_STEPS : ALL_STEPS.slice(1);
  }

  private _onType(e: CustomEvent<CallType>): void {
    const draft = this._draft;
    const next = applyType(draft, e.detail, this._type);
    // The id follows the name while it was not edited.
    if (draft.id === slugify(draft.name) || !draft.name) {
      next.id = uniqueId(slugify(next.name), this.definitions.map((d) => d.id));
    }
    this._type = e.detail;
    this._draft = next;
    this._dirty = true;
    this._problems = {};
  }

  private _onPhone(e: CustomEvent<{ value: string; model: PhoneModel }>): void {
    this._phone = e.detail.value;
    this._model = e.detail.model;
  }

  private _goToStep(e: CustomEvent<StepId>): void {
    const index = this._steps.findIndex(([id]) => id === e.detail);
    if (index >= 0) this._step = index;
  }

  private _onChange(e: CustomEvent<CallDefinition>): void {
    this._draft = e.detail;
    this._dirty = true;
    this._error = undefined;
    // Problems are checked again when the user moves on.
    const step = this._steps[this._step][0];
    if (this._problems[step]) this._problems = { ...this._problems, [step]: undefined };
  }

  /** Check one step; store and return its problems. */
  private async _check(index: number): Promise<string[]> {
    const step = this._steps[index][0];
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
      if (this._steps[this._step][0] === "type" && !this._type) {
        this._problems = { ...this._problems, type: ["Choose a type."] };
        return;
      }
      if ((await this._check(this._step)).length) return;
      this._step += 1;
      this._reached = Math.max(this._reached, this._step);
      // The summary lists what is still to fix in every step.
      if (this._steps[this._step][0] === "summary") await this._checkAll();
    });
  }

  private async _checkAll(): Promise<number> {
    let first = -1;
    for (let i = 0; i < this._steps.length; i++) {
      if ((await this._check(i)).length && first < 0) first = i;
    }
    return first;
  }

  private _goTo(index: number): void {
    if (index <= this._reached) this._step = index;
  }

  private _save(): Promise<void> {
    return this._run(async () => {
      const first = await this._checkAll();
      if (first >= 0) {
        this._step = first;
        return;
      }
      // Home Assistant validates again what it has to run.
      await api.saveDefinition(this.hass, savedForm(this._draft));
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
    const steps = this._steps;
    const [step] = steps[this._step];
    const problems = step === "summary" ? undefined : this._problems[step];
    const last = this._step === steps.length - 1;
    const wide = step === "design" || step === "summary";
    return html`
      <div
        class="editor ${wide ? "wide" : "narrow"}"
        @cb-definition-changed=${this._onChange}
        @cb-type-picked=${this._onType}
        @cb-phone-change=${this._onPhone}
        @cb-go-to=${this._goToStep}
      >
        <div class="title">
          <ha-icon icon=${this._type ? CALL_TYPES[this._type].icon : "mdi:phone-ring"}></ha-icon>
          <h2>${this.isNew ? "New call" : this._draft.name}</h2>
        </div>
        <ol class="steps" aria-label="Steps">
          ${steps.map(
            ([id, label], index) => html`
              <li>
                <button
                  class="step ${index < this._step ? "done" : ""} ${this._problems[id] ? "invalid" : ""}"
                  aria-current=${index === this._step ? "step" : "false"}
                  ?disabled=${index > this._reached}
                  @click=${() => this._goTo(index)}
                >
                  <span class="number">${index + 1}</span><span class="label">${label}</span>
                </button>
              </li>
            `,
          )}
        </ol>

        ${this._error ? html`<div class="card error" role="alert">${this._error}</div>` : ""}
        ${problems
          ? html`<div class="card problems" role="alert">
              <strong>Fix these before going on:</strong>
              <ul>
                ${problems.map((problem) => html`<li>${problem}</li>`)}
              </ul>
            </div>`
          : ""}

        <div class="body">${wide ? this._renderStep(step) : html`<div class="card">${this._renderStep(step)}</div>`}</div>

        <div class="footer">
          <div>
            ${this._step > 0
              ? html`<button @click=${() => (this._step -= 1)}><ha-icon icon="mdi:arrow-left"></ha-icon>Back: ${steps[this._step - 1][1]}</button>`
              : ""}
          </div>
          <div class="center">
            <button @click=${this._cancel}>Cancel</button>
            ${this.isNew ? "" : html`<button class="primary" ?disabled=${this._busy} @click=${this._save}>Save</button>`}
          </div>
          <div class="end">
            ${!last
              ? html`<button class="primary" ?disabled=${this._busy} @click=${this._next}>
                  Next: ${steps[this._step + 1][1]}<ha-icon icon="mdi:arrow-right"></ha-icon>
                </button>`
              : this.isNew
                ? html`<button class="primary" ?disabled=${this._busy} @click=${this._save}>Save</button>`
                : ""}
          </div>
        </div>
      </div>
    `;
  }

  private _renderStep(step: StepId) {
    const d = this._draft;
    switch (step) {
      case "type":
        return html`<cb-type-section .hass=${this.hass} .definition=${d} .devices=${this.devices} .users=${this.users} .type=${this._type}></cb-type-section>`;
      case "general":
        return html`<cb-general-section .hass=${this.hass} .definition=${d} .devices=${this.devices} .users=${this.users} .isNew=${this.isNew}></cb-general-section>`;
      case "activation":
        return html`<cb-activation-section .hass=${this.hass} .definition=${d} .devices=${this.devices} .users=${this.users}></cb-activation-section>`;
      case "recipients":
        return html`<cb-recipients-section .hass=${this.hass} .definition=${d} .devices=${this.devices} .users=${this.users}></cb-recipients-section>`;
      case "design":
        return html`<cb-designer .hass=${this.hass} .definition=${d} .devices=${this.devices} .model=${this._model} .phone=${this._phone}></cb-designer>`;
      case "summary":
        return html`<cb-summary-section
          .hass=${this.hass}
          .definition=${d}
          .devices=${this.devices}
          .users=${this.users}
          .problems=${this._problems}
          .model=${this._model}
          .phone=${this._phone}
        ></cb-summary-section>`;
    }
  }

  static override styles = [
    sharedStyles,
    css`
      .editor {
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      /* The editor fills the window: steps on top, buttons always at the
         bottom, the step in between (forms scroll, designer and summary
         columns scroll on their own). */
      .editor {
        height: calc(100vh - var(--header-height, 56px) - 40px);
        min-height: 480px;
      }
      .body {
        flex: 1;
        min-height: 0;
      }
      .editor.narrow .body {
        overflow: auto;
      }
      /* Form steps: everything in a readable width. */
      .editor.narrow > * {
        width: 100%;
        max-width: 860px;
        margin-inline: auto;
        box-sizing: border-box;
      }
      .editor > * {
        flex-shrink: 0;
      }
      .editor > .body {
        flex-shrink: 1;
      }
      .title {
        display: flex;
        align-items: center;
        gap: 10px;
      }

      .title h2 {
        margin: 0;
      }

      .title ha-icon {
        --mdc-icon-size: 28px;
        color: var(--primary-color);
      }

      /* Steps joined in one bar. */
      .steps {
        display: flex;
        margin: 0;
        padding: 0;
        list-style: none;
        border: 1px solid var(--divider-color);
        border-radius: 22px;
        overflow: hidden;
        background: var(--card-background-color);
      }

      .steps li {
        flex: 1 1 0;
        min-width: 0;
        display: flex;
      }

      .steps li + li {
        border-left: 1px solid var(--divider-color);
      }

      .step {
        flex: 1;
        min-width: 0;
        justify-content: center;
        border: 0;
        border-radius: 0;
        padding: 10px 8px;
        background: none;
      }

      .step .label {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .step .number {
        flex: none;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 20px;
        height: 20px;
        border-radius: 50%;
        background: var(--divider-color);
        font-size: 12px;
      }

      .step.done .number {
        background: rgba(var(--rgb-primary-color, 3, 169, 244), 0.25);
      }

      .step[aria-current="step"] {
        background: var(--primary-color);
        color: var(--text-primary-color, #fff);
      }

      .step[aria-current="step"] .number {
        background: var(--text-primary-color, #fff);
        color: var(--primary-color);
      }

      .step.invalid:not([aria-current="step"]) {
        color: var(--error-color);
      }

      .step.invalid .number {
        background: var(--error-color);
        color: #fff;
      }

      .footer {
        display: grid;
        grid-template-columns: 1fr auto 1fr;
        align-items: center;
        gap: 8px;
      }

      .footer .center {
        display: flex;
        gap: 8px;
      }

      .footer .end {
        display: flex;
        justify-content: flex-end;
      }

      @media (max-width: 700px) {
        .step .label {
          display: none;
        }
        .step[aria-current="step"] .label {
          display: inline;
        }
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
