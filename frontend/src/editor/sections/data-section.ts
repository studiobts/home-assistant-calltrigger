// Step 4: data collected when the call starts (snapshots, templates, active entities).

import { html } from "lit";
import { form, type FieldSchema, type FormData } from "../../components/form";
import { iconButton } from "../../components/fields";
import type { DataSource } from "../../types";
import { removeAt, replaceAt, uniqueId } from "../../utils";
import { SectionBase } from "../section-base";

const KINDS: readonly (readonly [DataSource["kind"], string])[] = [
  ["snapshot", "Camera snapshot"],
  ["template", "Text template"],
  ["active_entities", "Active entities"],
];

const NEW_SOURCE: Record<DataSource["kind"], DataSource> = {
  snapshot: { id: "snapshot", kind: "snapshot", entity_id: "" },
  template: { id: "text", kind: "template", template: "" },
  active_entities: { id: "entities", kind: "active_entities", entity_ids: [], state: "on" },
};

const LABELS = {
  id: "Id",
  entity_id: "Camera",
  template: "Template",
  entity_ids: "Entities",
  state: "Active when the state is",
};

const HELPERS = {
  id: "Screen elements show this data by its id.",
  template: "Variables passed to call_bridge.trigger_call are available, e.g. {{ message }}.",
};

const SCHEMAS: Record<DataSource["kind"], FieldSchema[]> = {
  snapshot: [{ name: "entity_id", required: true, selector: { entity: { filter: { domain: "camera" } } } }],
  template: [{ name: "template", required: true, selector: { template: {} } }],
  active_entities: [
    { name: "entity_ids", required: true, selector: { entity: { multiple: true } } },
    { name: "state", required: true, selector: { text: {} } },
  ],
};

export class CbDataSection extends SectionBase {
  private _set(index: number, value: FormData): void {
    const current = this.definition.data_sources[index];
    this.patch({
      data_sources: replaceAt(this.definition.data_sources, index, { ...current, ...value } as DataSource),
    });
  }

  private _add(kind: DataSource["kind"]): void {
    const sources = this.definition.data_sources;
    const source = { ...NEW_SOURCE[kind], id: uniqueId(NEW_SOURCE[kind].id, sources.map((s) => s.id)) };
    this.patch({ data_sources: [...sources, source] });
  }

  protected override render() {
    const sources = this.definition.data_sources;
    return html`
      <div class="stack">
        <p class="hint">
          Collected when the call starts. Short texts travel in the push, so the ringing screen
          shows them at once.
        </p>
        ${sources.map(
          (source, i) => html`
            <div class="item">
              <div class="item-head">
                <span class="badge">${KINDS.find(([k]) => k === source.kind)?.[1]}</span>
                ${iconButton("mdi:delete", "Remove", () => this.patch({ data_sources: removeAt(sources, i) }))}
              </div>
              ${form(
                this.hass,
                [{ name: "id", required: true, selector: { text: {} } }, ...SCHEMAS[source.kind]],
                source,
                LABELS,
                (v) => this._set(i, v),
                HELPERS,
              )}
            </div>
          `,
        )}
        <div class="row">
          ${KINDS.map(
            ([kind, label]) =>
              html`<button @click=${() => this._add(kind)}><ha-icon icon="mdi:plus"></ha-icon>${label}</button>`,
          )}
        </div>
      </div>
    `;
  }
}

customElements.define("cb-data-section", CbDataSection);
