// Step 7: what the call does, before saving.

import { html } from "lit";
import { CALL_TYPES } from "../../presets";
import { SectionBase } from "../section-base";
import { ACTION_KINDS } from "./actions-section";

export class CbSummarySection extends SectionBase {
  private _recipients(): string {
    const { device_ids, user_ids } = this.definition.targets;
    if (!device_ids.length && !user_ids.length) return "every paired device";
    const devices = this.devices.filter((d) => device_ids.includes(d.id)).map((d) => d.name);
    const users = this.users.filter((u) => user_ids.includes(u.id)).map((u) => `all devices of ${u.name}`);
    return [...devices, ...users].join(", ");
  }

  protected override render() {
    const d = this.definition;
    const rows = (screen: "ringing" | "active") => d.screens[screen]?.rows.length ?? 0;
    const items: [string, string][] = [
      ["Call", `${d.name} (${d.id}) · ${CALL_TYPES[d.type]?.label ?? d.type} · priority ${d.priority}${d.enabled ? "" : " · disabled"}`],
      [
        "Starts",
        d.options.automation_only
          ? "only from automations (call_bridge.trigger_call)"
          : `${d.triggers.length} trigger(s), ${d.conditions.length} condition(s), or from automations`,
      ],
      ["Rings", `${this._recipients()} for ${d.ring.timeout} s${d.ring.broadcast ? ", also after an answer" : ""}`],
      ["Escalation", d.ring.escalation ? `after ${d.ring.timeout} s, for ${d.ring.escalation.timeout} s` : "none"],
      ["Data", d.data_sources.map((s) => s.id).join(", ") || "none"],
      [
        "Buttons",
        d.actions.map((a) => `${a.label} (${ACTION_KINDS.find(([k]) => k === a.kind)?.[1] ?? a.kind})`).join(", ") ||
          "none",
      ],
      ["Screens", `ringing: ${rows("ringing")} row(s), active call: ${rows("active")} row(s)`],
    ];
    return html`
      <div class="stack">
        ${items.map(
          ([label, value]) => html`
            <div class="summary-row">
              <span class="muted">${label}</span>
              <span>${value}</span>
            </div>
          `,
        )}
      </div>
    `;
  }
}

customElements.define("cb-summary-section", CbSummarySection);
