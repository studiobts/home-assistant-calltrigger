// Name, id, type, priority and general options.

import { html } from "lit";
import { checkField, entityField, selectField, textField } from "../../components/fields";
import { CALL_TYPES, PRIORITIES } from "../../presets";
import type { CallType } from "../../types";
import { slugify } from "../../utils";
import { SectionBase } from "../section-base";

const TYPE_OPTIONS = (Object.keys(CALL_TYPES) as CallType[]).map(
  (type) => [type, CALL_TYPES[type].label] as const,
);

export class CbGeneralSection extends SectionBase {
  protected override render() {
    const d = this.definition;
    return html`
      <div class="stack">
        <div class="row">
          ${textField("Name", d.name, (name) =>
            // While the call is new, the id follows the name.
            this.patch(this.isNew ? { name, id: slugify(name) } : { name }),
          )}
          ${textField("Id", d.id, (id) => this.patch({ id }), { disabled: !this.isNew })}
        </div>
        <p class="hint">
          The id is used by <code>call_bridge.trigger_call</code> and cannot be changed after
          saving.
        </p>
        <div class="row">
          ${selectField("Type", d.type, TYPE_OPTIONS, (type) => this.patch({ type }))}
          ${selectField("Priority", d.priority, PRIORITIES, (priority) => this.patch({ priority }))}
        </div>
        ${checkField("Enabled", d.enabled, (enabled) => this.patch({ enabled }))}

        <h3>Stream preview while ringing</h3>
        <p class="hint">
          On Android the stream can start before the answer, muted. iOS shows it only after the
          answer.
        </p>
        ${checkField("Show the preview on the lock screen", d.options.preview_on_lock_screen, (value) =>
          this.patch({ options: { ...d.options, preview_on_lock_screen: value } }),
        )}
        <div class="row">
          ${entityField(
            this.hass,
            "Low resolution camera for the preview (optional)",
            d.options.preview_stream_entity,
            ["camera"],
            (value) =>
              this.patch({ options: { ...d.options, preview_stream_entity: value || undefined } }),
          )}
        </div>
      </div>
    `;
  }
}

customElements.define("cb-general-section", CbGeneralSection);
