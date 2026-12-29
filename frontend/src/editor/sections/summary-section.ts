// Last step: what the call does, and its screens as the phone shows them.

import { css, html, nothing, type PropertyValues } from "lit";
import { savedForm, screensOf } from "../../designer/blocks.ts";
import type { PhoneModel } from "../../designer/devices/devices.ts";
import { elementsOf, mainPage } from "../../designer/model.ts";
import "../../designer/phone-picker";
import { phoneStyles, phoneView } from "../../designer/preview";
import { ACTION_KINDS } from "../../designer/properties";
import { sharedStyles } from "../../styles";
import type { DataSource, Orientation, ScreenName } from "../../types";
import { SectionBase } from "../section-base";
import type { StepId } from "../validation";

const describeSource = (s: DataSource): string =>
  s.kind === "snapshot"
    ? `picture of ${s.entity_id || "a camera"}`
    : s.kind === "template"
      ? `template ${s.template}`
      : `entities in state ${s.state}`;

export class CbSummarySection extends SectionBase {
  static override properties = {
    ...SectionBase.properties,
    problems: { attribute: false },
    model: { attribute: false },
    phone: {},
    _screen: { state: true },
    _orientation: { state: true },
    _room: { state: true },
  };

  /** Problems of every step, found when the summary was opened. */
  declare problems: Partial<Record<StepId, string[]>>;
  declare model: PhoneModel;
  declare phone: string;
  declare _screen: ScreenName;
  declare _orientation: Orientation;
  declare _room: { width: number; height: number };

  private _resize = new ResizeObserver(([entry]) => {
    const { width, height } = entry.contentRect;
    this._room = { width, height };
  });

  constructor() {
    super();
    this._screen = "ringing";
    this._orientation = "portrait";
    this._room = { width: 0, height: 0 };
  }

  protected override firstUpdated(changed: PropertyValues<this>): void {
    super.firstUpdated(changed);
    this._resize.observe(this.renderRoot.querySelector(".fit")!);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this._resize.disconnect();
  }

  private _goTo(step: StepId): void {
    this.dispatchEvent(new CustomEvent("cb-go-to", { detail: step, bubbles: true, composed: true }));
  }

  private _recipients(): string {
    const { all, device_ids, user_ids } = this.definition.targets;
    if (all === undefined) return "not chosen";
    if (all) return "every paired device";
    if (!device_ids.length && !user_ids.length) return "nobody";
    const devices = this.devices.filter((d) => device_ids.includes(d.id)).map((d) => d.name);
    const users = this.users.filter((u) => user_ids.includes(u.id)).map((u) => `all devices of ${u.name}`);
    return [...devices, ...users].join(", ") || "nobody";
  }

  private _design(): string {
    const d = this.definition;
    return screensOf(d)
      .map((screen) => {
        const page = mainPage(d.screens[screen]);
        const blocks = elementsOf(page.portrait).length;
        const background = page.portrait.background?.type;
        return `${d.options.single_screen ? "Single screen" : screen === "ringing" ? "Ringing" : "Active call"}: ${blocks} block(s)${background ? `, ${background} background` : ""}, landscape ${page.landscape ? "custom" : "automatic"}`;
      })
      .join(" · ");
  }

  protected override render() {
    const d = savedForm(this.definition);
    const single = !!d.options.single_screen;
    const buttons = d.actions.map((a) => `${a.label} (${ACTION_KINDS.find(([k]) => k === a.kind)?.[1] ?? a.kind})`);
    const sections: [StepId, string, string[]][] = [
      ["general", "Call", [`${d.name} (${d.id}) · priority ${d.priority}${d.enabled ? "" : " · disabled"}`]],
      [
        "activation",
        "Activation",
        [d.options.automation_only ? "Only from automations (calltrigger.trigger_call)" : `${d.triggers.length} trigger(s), ${d.conditions.length} condition(s), or from automations`],
      ],
      [
        "recipients",
        "Recipients & ring",
        [
          `${this._recipients()} for ${d.ring.timeout} s${d.ring.broadcast ? `, also after ${single ? "a confirmation" : "an answer"}` : ""}`,
          d.ring.escalation ? `Escalation after ${d.ring.timeout} s, for ${d.ring.escalation.timeout} s` : "No escalation",
          ...(single ? [] : [`Audio after the answer: ${d.options.audio_output === "earpiece" ? "earpiece" : "loudspeaker"}`]),
        ],
      ],
      ["design", "Design", [this._design()]],
      ["design", "Buttons", buttons.length ? buttons : ["None"]],
      ["design", "Data read when the call starts", d.data_sources.length ? d.data_sources.map(describeSource) : ["None"]],
    ];
    const problems = Object.entries(this.problems ?? {}).flatMap(([step, list]) => (list ?? []).map((p) => [step as StepId, p] as const));
    return html`
      <div class="summary">
        <div class="data stack">
          ${problems.length
            ? html`<div class="card problems" role="alert">
                <strong>Fix these before saving:</strong>
                <ul>
                  ${problems.map(([step, problem]) => html`<li><span>${problem}</span><button @click=${() => this._goTo(step)}>Fix</button></li>`)}
                </ul>
              </div>`
            : nothing}
          ${sections.map(
            ([step, label, lines], i) => html`
              <div class="item">
                <div class="spread">
                  <h3>${label}</h3>
                  ${sections.findIndex(([s]) => s === step) === i ? html`<button @click=${() => this._goTo(step)}>Edit</button>` : nothing}
                </div>
                ${lines.map((line) => html`<div class="muted">${line}</div>`)}
              </div>
            `,
          )}
        </div>
        <div class="preview">
          <div class="toolbar">
            ${single
              ? nothing
              : html`<div class="seg" role="group" aria-label="Screen">
                  ${screensOf(d).map(
                    (s) => html`<button aria-pressed=${this._screen === s} @click=${() => (this._screen = s)}>${s === "ringing" ? "Ringing" : "Active call"}</button>`,
                  )}
                </div>`}
            <div class="seg" role="group" aria-label="Orientation">
              ${(["portrait", "landscape"] as const).map(
                (o) => html`<button aria-pressed=${this._orientation === o} @click=${() => (this._orientation = o)}>${o === "portrait" ? "Portrait" : "Landscape"}</button>`,
              )}
            </div>
            <cb-phone-picker .hass=${this.hass} .devices=${this.devices} .value=${this.phone}></cb-phone-picker>
          </div>
          ${this._orientation === "landscape"
            ? html`<p class="hint">${mainPage(d.screens[this._screen]).landscape ? "Custom landscape layout." : "Landscape generated from the portrait layout."}</p>`
            : nothing}
          <div class="fit">
            ${this.model && this._room.width
              ? phoneView({
                  hass: this.hass,
                  definition: d,
                  model: this.model,
                  screen: this._screen,
                  orientation: this._orientation,
                  room: this._room,
                  editable: false,
                  selection: null,
                })
              : nothing}
          </div>
        </div>
      </div>
    `;
  }

  static override styles = [
    sharedStyles,
    phoneStyles,
    css`
      :host {
        display: block;
        height: 100%;
        min-height: 0;
      }
      .summary {
        display: grid;
        grid-template-columns: minmax(280px, 420px) 1fr;
        gap: 16px;
        height: 100%;
        min-height: 0;
      }
      .data {
        overflow: auto;
        min-height: 0;
      }
      .item {
        border-bottom: 1px solid var(--divider-color);
        padding-bottom: 10px;
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .problems {
        border-color: var(--error-color);
      }
      .problems ul {
        margin: 8px 0 0;
        padding: 0;
        list-style: none;
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .problems li {
        display: flex;
        gap: 8px;
        align-items: center;
        justify-content: space-between;
      }
      .preview {
        display: flex;
        flex-direction: column;
        gap: 10px;
        min-height: 0;
      }
      .toolbar {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        align-items: center;
        justify-content: center;
      }
      .seg {
        display: inline-flex;
      }
      .seg button {
        border-radius: 0;
      }
      .seg button:first-child {
        border-radius: 18px 0 0 18px;
      }
      .seg button:last-child {
        border-radius: 0 18px 18px 0;
      }
      .seg button + button {
        border-left-width: 0;
      }
      .seg button[aria-pressed="true"] {
        background: var(--primary-color);
        border-color: var(--primary-color);
        color: var(--text-primary-color, #fff);
      }
      .fit {
        flex: 1;
        min-height: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        overflow: hidden;
      }
      .hint {
        text-align: center;
      }
    `,
  ];
}

customElements.define("cb-summary-section", CbSummarySection);
