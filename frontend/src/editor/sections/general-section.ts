// The call: name, id, priority and general options.

import { html } from "lit";
import { form, options, type FormData } from "../../components/form";
import { PRIORITIES } from "../../presets";
import { slugify } from "../../utils";
import { SectionBase } from "../section-base";

const LABELS = {
  name: "Name",
  id: "Id",
  priority: "Priority",
  enabled: "Enabled",
};

const HELPERS = {
  id: "Used by calltrigger.trigger_call; it cannot be changed after saving.",
};

export class CbGeneralSection extends SectionBase {
  private _onChange(value: FormData): void {
    const d = this.definition;
    const name = value.name ?? "";
    // While the call is new the id follows the name, unless it was edited.
    const idFollowsName = this.isNew && d.id === slugify(d.name) && value.id === d.id;
    this.patch({
      name,
      id: idFollowsName ? slugify(name) : (value.id ?? ""),
      priority: value.priority,
      enabled: value.enabled ?? false,
    });
  }

  protected override render() {
    const d = this.definition;
    const schema = [
      { name: "name", required: true, selector: { text: {} } },
      { name: "id", required: true, disabled: !this.isNew, selector: { text: {} } },
      { name: "priority", required: true, selector: { select: { mode: "dropdown", options: options(PRIORITIES) } } },
      { name: "enabled", selector: { boolean: {} } },
    ];
    const data = {
      name: d.name,
      id: d.id,
      priority: d.priority,
      enabled: d.enabled,
    };
    return html`${form(this.hass, schema, data, LABELS, (v) => this._onChange(v), HELPERS)}`;
  }
}

customElements.define("cb-general-section", CbGeneralSection);
