// Step 5: buttons available on the call screens.

import { html } from "lit";
import { form, options, selector, type FieldSchema, type FormData } from "../../components/form";
import { iconButton } from "../../components/fields";
import type { Action, ActionKind, ActionStep } from "../../types";
import { moveAt, removeAt, replaceAt, uniqueId } from "../../utils";
import { SectionBase } from "../section-base";

export const ACTION_KINDS: readonly (readonly [ActionKind, string])[] = [
  ["script", "Run Home Assistant actions"],
  ["acknowledge", "Take over (stop ringing elsewhere)"],
  ["hangup", "Hang up"],
  ["tel", "Phone call"],
  ["url", "Open a link"],
];

const STYLES = options([
  ["primary", "Primary"],
  ["secondary", "Secondary"],
  ["danger", "Danger"],
]);

const SCREENS = options([
  ["ringing", "Ringing screen"],
  ["active", "Active call screen"],
]);

const LABELS = {
  label: "Label",
  id: "Id",
  icon: "Icon",
  style: "Style",
  requires_code: "Ask for a code (e.g. alarm PIN)",
  target: "Phone number",
  url: "Link",
  visible_in: "Shown on",
  require_confirm: "Ask for confirmation",
  require_biometric: "Require fingerprint or screen unlock",
  close_call_after: "End the call afterwards",
  device_ids: "Only on these devices (none: all)",
};

const HELPERS = {
  requires_code: "The code is available to the actions below as {{ code }}.",
};

export class CbActionsSection extends SectionBase {
  private _set(index: number, changes: Partial<Action>): void {
    const actions = this.definition.actions;
    this.patch({ actions: replaceAt(actions, index, { ...actions[index], ...changes }) });
  }

  private _add(kind: ActionKind): void {
    const actions = this.definition.actions;
    const action: Action = {
      id: uniqueId(kind, actions.map((a) => a.id)),
      kind,
      label: ACTION_KINDS.find(([k]) => k === kind)![1],
      visible_in: ["active"],
      ...(kind === "script" ? { sequence: [] } : {}),
    };
    this.patch({ actions: [...actions, action] });
  }

  private _schema(action: Action): FieldSchema[] {
    const kindFields: FieldSchema[] =
      action.kind === "script"
        ? [{ name: "requires_code", selector: { boolean: {} } }]
        : action.kind === "tel"
          ? [{ name: "target", required: true, selector: { text: { type: "tel" } } }]
          : action.kind === "url"
            ? [{ name: "url", required: true, selector: { text: { type: "url" } } }]
            : [];
    return [
      { name: "label", required: true, selector: { text: {} } },
      { name: "id", required: true, selector: { text: {} } },
      { name: "icon", selector: { icon: {} } },
      { name: "style", selector: { select: { mode: "dropdown", options: STYLES } } },
      ...kindFields,
      { name: "visible_in", required: true, selector: { select: { multiple: true, mode: "list", options: SCREENS } } },
      { name: "require_confirm", selector: { boolean: {} } },
      { name: "require_biometric", selector: { boolean: {} } },
      { name: "close_call_after", selector: { boolean: {} } },
      ...(this.deviceOptions.length
        ? [
            {
              name: "device_ids",
              selector: { select: { multiple: true, mode: "list", options: options(this.deviceOptions) } },
            },
          ]
        : []),
    ];
  }

  private _onForm(index: number, action: Action, v: FormData): void {
    this._set(index, {
      label: v.label ?? "",
      id: v.id ?? "",
      icon: v.icon || undefined,
      style: v.style,
      requires_code: action.kind === "script" ? (v.requires_code ?? false) : undefined,
      // Phone number and link share the `target` field of the definition.
      target: action.kind === "tel" ? v.target : action.kind === "url" ? v.url : undefined,
      visible_in: v.visible_in ?? [],
      require_confirm: v.require_confirm ?? false,
      require_biometric: v.require_biometric ?? false,
      close_call_after: v.close_call_after ?? false,
      device_ids: v.device_ids?.length ? v.device_ids : undefined,
    });
  }

  protected override render() {
    const actions = this.definition.actions;
    return html`
      <div class="stack">
        <p class="hint">Actions become buttons that you place on the screens in the next step.</p>
        ${actions.map(
          (a, i) => html`
            <div class="item">
              <div class="item-head">
                <span class="badge">${ACTION_KINDS.find(([k]) => k === a.kind)?.[1] ?? a.kind}</span>
                <span>
                  ${iconButton("mdi:arrow-up", "Move up", () => this.patch({ actions: moveAt(actions, i, -1) }), { disabled: i === 0 })}
                  ${iconButton("mdi:arrow-down", "Move down", () => this.patch({ actions: moveAt(actions, i, 1) }), { disabled: i === actions.length - 1 })}
                  ${iconButton("mdi:delete", "Remove", () => this.patch({ actions: removeAt(actions, i) }))}
                </span>
              </div>
              ${form(
                this.hass,
                this._schema(a),
                { ...a, url: a.kind === "url" ? a.target : undefined, visible_in: a.visible_in ?? ["active"] },
                LABELS,
                (v) => this._onForm(i, a, v),
                HELPERS,
              )}
              ${a.kind === "script"
                ? html`
                    <h3>Actions</h3>
                    <p class="hint">They run with the permissions of the Home Assistant user of the phone.</p>
                    ${selector<ActionStep[]>(this.hass, { action: {} }, a.sequence ?? [], (sequence) =>
                      this._set(i, { sequence: sequence ?? [] }),
                    )}
                  `
                : ""}
            </div>
          `,
        )}
        <div class="row">
          ${ACTION_KINDS.map(
            ([kind, label]) =>
              html`<button @click=${() => this._add(kind)}><ha-icon icon="mdi:plus"></ha-icon>${label}</button>`,
          )}
        </div>
      </div>
    `;
  }
}

customElements.define("cb-actions-section", CbActionsSection);
