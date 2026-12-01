// Step 1: name, id, type, priority and general options.

import { html } from "lit";
import { form, options, type FormData } from "../../components/form";
import { CALL_TYPES, PRIORITIES } from "../../presets";
import type { CallType } from "../../types";
import { slugify } from "../../utils";
import { SectionBase } from "../section-base";

const TYPE_OPTIONS = options(
  (Object.keys(CALL_TYPES) as CallType[]).map((type) => [type, CALL_TYPES[type].label] as const),
);

const LABELS = {
  name: "Name",
  id: "Id",
  type: "Type",
  priority: "Priority",
  enabled: "Enabled",
  preview_on_lock_screen: "Show the stream preview on the lock screen",
  preview_stream_entity: "Low resolution camera for the preview (optional)",
};

const HELPERS = {
  id: "Used by call_bridge.trigger_call; it cannot be changed after saving.",
  preview_on_lock_screen:
    "On Android the stream can start before the answer, muted. iOS shows it only after the answer.",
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
      type: value.type,
      priority: value.priority,
      enabled: value.enabled ?? false,
      options: {
        ...d.options,
        preview_on_lock_screen: value.preview_on_lock_screen ?? false,
        preview_stream_entity: value.preview_stream_entity || undefined,
      },
    });
  }

  protected override render() {
    const d = this.definition;
    const schema = [
      { name: "name", required: true, selector: { text: {} } },
      { name: "id", required: true, disabled: !this.isNew, selector: { text: {} } },
      { name: "type", required: true, selector: { select: { mode: "dropdown", options: TYPE_OPTIONS } } },
      { name: "priority", required: true, selector: { select: { mode: "dropdown", options: options(PRIORITIES) } } },
      { name: "enabled", selector: { boolean: {} } },
      { name: "preview_on_lock_screen", selector: { boolean: {} } },
      { name: "preview_stream_entity", selector: { entity: { filter: { domain: "camera" } } } },
    ];
    const data = {
      name: d.name,
      id: d.id,
      type: d.type,
      priority: d.priority,
      enabled: d.enabled,
      preview_on_lock_screen: d.options.preview_on_lock_screen ?? true,
      preview_stream_entity: d.options.preview_stream_entity,
    };
    return html`${form(this.hass, schema, data, LABELS, (v) => this._onChange(v), HELPERS)}`;
  }
}

customElements.define("cb-general-section", CbGeneralSection);
