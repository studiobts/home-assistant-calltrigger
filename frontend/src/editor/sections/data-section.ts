// Data collected when the call starts: snapshots, templates, active entities.

import { html, type TemplateResult } from "lit";
import { addMenu, entityField, iconButton, textArea, textField } from "../../components/fields";
import type { DataSource } from "../../types";
import { removeAt, replaceAt, uniqueId } from "../../utils";
import { SectionBase } from "../section-base";

const KINDS = [
  ["snapshot", "Camera snapshot"],
  ["template", "Text template"],
  ["active_entities", "Active entities"],
] as const;

const NEW_SOURCE: Record<DataSource["kind"], DataSource> = {
  snapshot: { id: "snapshot", kind: "snapshot", entity_id: "" },
  template: { id: "text", kind: "template", template: "" },
  active_entities: { id: "entities", kind: "active_entities", entity_ids: [], state: "on" },
};

export class CbDataSection extends SectionBase {
  private _set(index: number, source: DataSource): void {
    this.patch({ data_sources: replaceAt(this.definition.data_sources, index, source) });
  }

  private _fields(s: DataSource, set: (s: DataSource) => void): TemplateResult {
    switch (s.kind) {
      case "snapshot":
        return entityField(this.hass, "Camera", s.entity_id, ["camera"], (entity_id) => set({ ...s, entity_id }));
      case "template":
        return html`
          ${textArea("Template", s.template, (template) => set({ ...s, template }))}
          <p class="hint">
            Jinja template. Variables passed to <code>trigger_call</code> are available, e.g.
            <code>{{ message }}</code>.
          </p>
        `;
      case "active_entities":
        return html`<div class="row">
          ${textField("Entities (comma separated)", s.entity_ids.join(", "), (raw) =>
            set({ ...s, entity_ids: raw.split(",").map((v) => v.trim()).filter(Boolean) }),
          )}
          ${textField("Active state", s.state, (state) => set({ ...s, state }), { placeholder: "on" })}
        </div>`;
    }
  }

  protected override render() {
    const sources = this.definition.data_sources;
    return html`
      <div class="stack">
        <p class="hint">
          Collected when the call starts. Screen elements show them by their id. Short texts
          travel in the push, so the ringing screen can show them at once.
        </p>
        ${sources.map(
          (s, i) => html`
            <div class="item">
              <div class="item-head">
                <span class="badge">${KINDS.find(([k]) => k === s.kind)?.[1]}</span>
                ${iconButton("mdi:delete", "Remove", () => this.patch({ data_sources: removeAt(sources, i) }))}
              </div>
              <div class="row">${textField("Id", s.id, (id) => this._set(i, { ...s, id }))}</div>
              ${this._fields(s, (next) => this._set(i, next))}
            </div>
          `,
        )}
        ${addMenu("Add data source", KINDS, (kind) => {
          const source = { ...NEW_SOURCE[kind] };
          source.id = uniqueId(source.id, sources.map((s) => s.id));
          this.patch({ data_sources: [...sources, source] });
        })}
      </div>
    `;
  }
}

customElements.define("cb-data-section", CbDataSection);
