// Buttons available on the call screens.

import { html, type TemplateResult } from "lit";
import {
  addMenu,
  checkField,
  iconButton,
  multiCheck,
  selectField,
  textArea,
  textField,
} from "../../components/fields";
import type { Action, ActionKind } from "../../types";
import { moveAt, removeAt, replaceAt, uniqueId } from "../../utils";
import { SectionBase } from "../section-base";

const KINDS: readonly (readonly [ActionKind, string])[] = [
  ["service", "Run a Home Assistant action"],
  ["acknowledge", "Take over (stop ringing elsewhere)"],
  ["hangup", "Hang up"],
  ["tel", "Phone call"],
  ["url", "Open a link"],
];

const STYLES = [
  ["primary", "Primary"],
  ["secondary", "Secondary"],
  ["danger", "Danger"],
] as const;

const SCREENS = [
  ["ringing", "Ringing screen"],
  ["active", "Active call screen"],
] as const;

export class CbActionsSection extends SectionBase {
  private _set(index: number, action: Action): void {
    this.patch({ actions: replaceAt(this.definition.actions, index, action) });
  }

  private _services(): string[] {
    return Object.entries(this.hass.services)
      .flatMap(([domain, services]) => Object.keys(services).map((s) => `${domain}.${s}`))
      .sort();
  }

  private _kindFields(a: Action, set: (a: Action) => void): TemplateResult | string {
    switch (a.kind) {
      case "service":
        return html`
          <div class="row">
            <label class="field grow">
              Action
              <input
                list="services"
                .value=${a.service ?? ""}
                placeholder="lock.unlock"
                @change=${(e: Event) => set({ ...a, service: (e.target as HTMLInputElement).value.trim() })}
              />
              <datalist id="services">
                ${this._services().map((s) => html`<option value=${s}></option>`)}
              </datalist>
            </label>
            ${textField("Code field (optional)", a.code_field, (v) => set({ ...a, code_field: v || undefined }), {
              placeholder: "code",
            })}
          </div>
          ${textArea("Data (JSON)", JSON.stringify(a.data ?? {}, null, 2), (raw) => {
            try {
              set({ ...a, data: raw.trim() ? JSON.parse(raw) : {} });
            } catch {
              alert("Invalid JSON");
            }
          })}
          <p class="hint">
            With a code field, the app asks for a code (e.g. the alarm PIN) and puts it in that
            data field. The action runs with the permissions of the phone's user.
          </p>
        `;
      case "tel":
        return textField("Phone number", a.target, (target) => set({ ...a, target }), { placeholder: "112" });
      case "url":
        return textField("Link", a.target, (target) => set({ ...a, target }), { placeholder: "https://…" });
      default:
        return "";
    }
  }

  protected override render() {
    const actions = this.definition.actions;
    return html`
      <div class="stack">
        <p class="hint">Actions become buttons that you place on the screens.</p>
        ${actions.map(
          (a, i) => html`
            <div class="item">
              <div class="item-head">
                <span class="badge">${KINDS.find(([k]) => k === a.kind)?.[1]}</span>
                <span>
                  ${iconButton("mdi:arrow-up", "Move up", () => this.patch({ actions: moveAt(actions, i, -1) }), { disabled: i === 0 })}
                  ${iconButton("mdi:arrow-down", "Move down", () => this.patch({ actions: moveAt(actions, i, 1) }), { disabled: i === actions.length - 1 })}
                  ${iconButton("mdi:delete", "Remove", () => this.patch({ actions: removeAt(actions, i) }))}
                </span>
              </div>
              <div class="row">
                ${textField("Label", a.label, (label) => this._set(i, { ...a, label }))}
                ${textField("Id", a.id, (id) => this._set(i, { ...a, id }))}
                ${textField("Icon", a.icon, (icon) => this._set(i, { ...a, icon: icon || undefined }), { placeholder: "mdi:lock-open" })}
                ${selectField("Style", a.style ?? "secondary", STYLES, (style) => this._set(i, { ...a, style }))}
              </div>
              ${this._kindFields(a, (next) => this._set(i, next))}
              ${multiCheck("Shown on", a.visible_in ?? ["active"], SCREENS, (visible_in) =>
                this._set(i, { ...a, visible_in: visible_in as Action["visible_in"] }),
              )}
              <div class="row">
                ${checkField("Ask for confirmation", a.require_confirm, (v) => this._set(i, { ...a, require_confirm: v }))}
                ${checkField("Require fingerprint / unlock", a.require_biometric, (v) => this._set(i, { ...a, require_biometric: v }))}
                ${checkField("End the call afterwards", a.close_call_after, (v) => this._set(i, { ...a, close_call_after: v }))}
              </div>
              ${multiCheck("Only on these devices (none: all)", a.device_ids ?? [], this.deviceOptions, (ids) =>
                this._set(i, { ...a, device_ids: ids.length ? ids : undefined }),
              )}
            </div>
          `,
        )}
        ${addMenu("Add action", KINDS, (kind) => {
          const label = KINDS.find(([k]) => k === kind)![1];
          const action: Action = {
            id: uniqueId(kind, actions.map((a) => a.id)),
            kind,
            label,
            visible_in: ["active"],
            ...(kind === "service" ? { service: "", data: {} } : {}),
          };
          this.patch({ actions: [...actions, action] });
        })}
      </div>
    `;
  }
}

customElements.define("cb-actions-section", CbActionsSection);
