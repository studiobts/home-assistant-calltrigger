// Step 2: triggers and conditions, with the native automation editors.

import { html } from "lit";
import { form, selector } from "../../components/form";
import type { Condition, Trigger } from "../../types";
import { SectionBase } from "../section-base";

export class CbActivationSection extends SectionBase {
  protected override render() {
    const d = this.definition;
    const automationOnly = d.options.automation_only ?? false;
    return html`
      <div class="stack">
        ${form(
          this.hass,
          [{ name: "automation_only", selector: { boolean: {} } }],
          { automation_only: automationOnly },
          { automation_only: "Start this call only from automations" },
          (v) => this.patch({ options: { ...d.options, automation_only: v.automation_only ?? false } }),
          { automation_only: "No triggers here: an automation calls calltrigger.trigger_call when needed." },
        )}

        ${automationOnly
          ? ""
          : html`
              <h3>Triggers</h3>
              <p class="hint">The call starts when any trigger fires and all the conditions are true.</p>
              ${selector<Trigger[]>(this.hass, { trigger: {} }, d.triggers, (triggers) =>
                this.patch({ triggers: triggers ?? [] }),
              )}

              <h3>Conditions</h3>
              <p class="hint">Optional. Checked only for the triggers above.</p>
              ${selector<Condition[]>(this.hass, { condition: {} }, d.conditions, (conditions) =>
                this.patch({ conditions: conditions ?? [] }),
              )}
            `}

        <h3>From an automation</h3>
        <p class="hint">
          The call can always be started from an automation or a script too; the conditions above
          do not apply then.
        </p>
        <pre>action: calltrigger.trigger_call
data:
  call_id: ${d.id}
  variables: {}        # optional, used by the templates
  overrides: {}        # optional, e.g. camera_entity: camera.garage</pre>
      </div>
    `;
  }
}

customElements.define("cb-activation-section", CbActivationSection);
