// The call: name, id, priority, number of screens and general options.

import { html } from "lit";
import { form, options, type FormData } from "../../components/form";
import { PRIORITIES } from "../../presets";
import { slugify } from "../../utils";
import { SectionBase } from "../section-base";

const LABELS = {
  name: "Name",
  id: "Id",
  priority: "Priority",
  screens: "Screens",
  enabled: "Enabled",
};

const SCREENS = [
  ["two", "Two: ringing, then the active call"],
  ["single", "One: confirm or decline, nothing opens after"],
] as const;

const HELPERS = {
  id: "Used by calltrigger.trigger_call; it cannot be changed after saving.",
  screens:
    "With one screen the phone shows Decline and Confirm: use it when there is nothing more to see or hear after answering. App versions without this option still show Answer, then the same screen again.",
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
      options: { ...d.options, single_screen: value.screens === "single" },
    });
  }

  protected override render() {
    const d = this.definition;
    const schema = [
      { name: "name", required: true, selector: { text: {} } },
      { name: "id", required: true, disabled: !this.isNew, selector: { text: {} } },
      { name: "priority", required: true, selector: { select: { mode: "dropdown", options: options(PRIORITIES) } } },
      { name: "screens", required: true, selector: { select: { mode: "dropdown", options: options(SCREENS) } } },
      { name: "enabled", selector: { boolean: {} } },
    ];
    const data = {
      name: d.name,
      id: d.id,
      priority: d.priority,
      screens: d.options.single_screen ? "single" : "two",
      enabled: d.enabled,
    };
    return html`${form(this.hass, schema, data, LABELS, (v) => this._onChange(v), HELPERS)}`;
  }
}

customElements.define("cb-general-section", CbGeneralSection);
