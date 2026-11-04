// Triggers, conditions and the service call snippet.

import { html, type TemplateResult } from "lit";
import {
  addMenu,
  entityField,
  iconButton,
  numberField,
  textArea,
  textField,
} from "../../components/fields";
import type { Condition, Trigger } from "../../types";
import { removeAt, replaceAt } from "../../utils";
import { SectionBase } from "../section-base";

const TRIGGER_KINDS = [
  ["state", "Entity changes state"],
  ["numeric", "Numeric value in range"],
  ["pressed", "Event / button entity pressed"],
  ["event", "Home Assistant event"],
] as const;

const CONDITION_KINDS = [
  ["state", "Entity is in a state"],
  ["time", "Time window"],
] as const;

const NEW_TRIGGER: Record<Trigger["kind"], Trigger> = {
  state: { kind: "state", entity_id: "" },
  numeric: { kind: "numeric", entity_id: "" },
  pressed: { kind: "pressed", entity_id: "" },
  event: { kind: "event", event_type: "" },
};

const NEW_CONDITION: Record<Condition["kind"], Condition> = {
  state: { kind: "state", entity_id: "", state: "" },
  time: { kind: "time", after: "22:00", before: "07:00" },
};

/** Optional text value: empty means "not set". */
const opt = (value: string): string | undefined => value || undefined;

export class CbActivationSection extends SectionBase {
  private _setTrigger(index: number, trigger: Trigger): void {
    this.patch({ triggers: replaceAt(this.definition.triggers, index, trigger) });
  }

  private _setCondition(index: number, condition: Condition): void {
    this.patch({ conditions: replaceAt(this.definition.conditions, index, condition) });
  }

  private _triggerFields(t: Trigger, set: (t: Trigger) => void): TemplateResult {
    switch (t.kind) {
      case "state":
        return html`<div class="row">
          ${entityField(this.hass, "Entity", t.entity_id, [], (entity_id) => set({ ...t, entity_id }))}
          ${textField("From (optional)", t.from, (v) => set({ ...t, from: opt(v) }), { placeholder: "any" })}
          ${textField("To (optional)", t.to, (v) => set({ ...t, to: opt(v) }), { placeholder: "any" })}
        </div>`;
      case "numeric":
        return html`<div class="row">
          ${entityField(this.hass, "Entity", t.entity_id, [], (entity_id) => set({ ...t, entity_id }))}
          ${numberField("Above", t.above, (above) => set({ ...t, above }))}
          ${numberField("Below", t.below, (below) => set({ ...t, below }))}
        </div>`;
      case "pressed":
        return html`<div class="row">
          ${entityField(this.hass, "Entity", t.entity_id, ["event", "button", "input_button"], (entity_id) =>
            set({ ...t, entity_id }),
          )}
        </div>`;
      case "event":
        return html`<div class="row">
          ${textField("Event type", t.event_type, (event_type) => set({ ...t, event_type }))}
          ${textArea("Event data to match (JSON, optional)", t.event_data ? JSON.stringify(t.event_data) : "", (raw) => {
            try {
              set({ ...t, event_data: raw.trim() ? JSON.parse(raw) : undefined });
            } catch {
              alert("Invalid JSON");
            }
          })}
        </div>`;
    }
  }

  private _conditionFields(c: Condition, set: (c: Condition) => void): TemplateResult {
    if (c.kind === "state") {
      return html`<div class="row">
        ${entityField(this.hass, "Entity", c.entity_id, [], (entity_id) => set({ ...c, entity_id }))}
        ${textField("State", c.state, (state) => set({ ...c, state }))}
      </div>`;
    }
    return html`<div class="row">
      <label class="field">
        After
        <input type="time" .value=${c.after ?? ""} @change=${(e: Event) => set({ ...c, after: (e.target as HTMLInputElement).value })} />
      </label>
      <label class="field">
        Before
        <input type="time" .value=${c.before ?? ""} @change=${(e: Event) => set({ ...c, before: (e.target as HTMLInputElement).value })} />
      </label>
    </div>`;
  }

  protected override render() {
    const d = this.definition;
    return html`
      <div class="stack">
        <h3>Triggers</h3>
        <p class="hint">The call starts when any trigger fires and every condition is true.</p>
        ${d.triggers.map(
          (t, i) => html`
            <div class="item">
              <div class="item-head">
                <span class="badge">${TRIGGER_KINDS.find(([k]) => k === t.kind)?.[1]}</span>
                ${iconButton("mdi:delete", "Remove", () => this.patch({ triggers: removeAt(d.triggers, i) }))}
              </div>
              ${this._triggerFields(t, (next) => this._setTrigger(i, next))}
            </div>
          `,
        )}
        ${addMenu("Add trigger", TRIGGER_KINDS, (kind) =>
          this.patch({ triggers: [...d.triggers, { ...NEW_TRIGGER[kind] }] }),
        )}

        <h3>Conditions</h3>
        ${d.conditions.map(
          (c, i) => html`
            <div class="item">
              <div class="item-head">
                <span class="badge">${CONDITION_KINDS.find(([k]) => k === c.kind)?.[1]}</span>
                ${iconButton("mdi:delete", "Remove", () => this.patch({ conditions: removeAt(d.conditions, i) }))}
              </div>
              ${this._conditionFields(c, (next) => this._setCondition(i, next))}
            </div>
          `,
        )}
        ${addMenu("Add condition", CONDITION_KINDS, (kind) =>
          this.patch({ conditions: [...d.conditions, { ...NEW_CONDITION[kind] }] }),
        )}

        <h3>From an automation</h3>
        <p class="hint">
          For complex cases, start the call from an automation. Panel conditions do not apply
          then: the automation decides.
        </p>
        <pre>action: call_bridge.trigger_call
data:
  call_id: ${d.id}
  variables: {}        # optional, used by the templates
  overrides: {}        # optional, e.g. camera_entity: camera.garage</pre>
      </div>
    `;
  }
}

customElements.define("cb-activation-section", CbActivationSection);
