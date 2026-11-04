// Screen layout as a list of rows and columns. The drag & drop builder will
// edit the same structure later.

import { css, html, type TemplateResult } from "lit";
import {
  addMenu,
  checkField,
  entityField,
  iconButton,
  numberField,
  selectField,
  textField,
} from "../../components/fields";
import { sharedStyles } from "../../styles";
import type { Column, DataSource, ElementType, Row, ScreenElement, ScreenName } from "../../types";
import { moveAt, removeAt, replaceAt } from "../../utils";
import { SectionBase } from "../section-base";

const ELEMENTS: readonly (readonly [ElementType, string])[] = [
  ["stream", "Live stream"],
  ["snapshot", "Snapshot"],
  ["image", "Image"],
  ["text", "Text"],
  ["tts", "Read aloud (TTS)"],
  ["entity", "Entity state"],
  ["entity_list", "Entity list"],
  ["countdown", "Countdown"],
  ["button", "Button"],
  ["spacer", "Space"],
  ["divider", "Divider"],
];

const TEXT_STYLES = [
  ["title", "Title"],
  ["body", "Body"],
  ["warning", "Warning"],
] as const;

const SCREENS: readonly (readonly [ScreenName, string, string])[] = [
  ["ringing", "Ringing", "Shown while the phone rings, before the answer."],
  ["active", "Active call", "Shown after the answer."],
];

export class CbScreensSection extends SectionBase {
  static override properties = { ...SectionBase.properties, _screen: { state: true } };

  declare _screen: ScreenName;

  constructor() {
    super();
    this._screen = "ringing";
  }

  private get _rows(): Row[] {
    return this.definition.screens[this._screen]?.rows ?? [];
  }

  private _setRows(rows: Row[]): void {
    this.patch({ screens: { ...this.definition.screens, [this._screen]: { rows } } });
  }

  private _setColumn(rowIndex: number, colIndex: number, column: Column): void {
    const row = this._rows[rowIndex];
    this._setRows(replaceAt(this._rows, rowIndex, { ...row, columns: replaceAt(row.columns, colIndex, column) }));
  }

  /** Data source choices of the given kinds, for the `source` field. */
  private _sources(kinds: DataSource["kind"][]): [string, string][] {
    return [
      ["", "—"],
      ...this.definition.data_sources
        .filter((s) => kinds.includes(s.kind))
        .map((s): [string, string] => [s.id, s.id]),
    ];
  }

  private _elementFields(el: ScreenElement, set: (el: ScreenElement) => void): TemplateResult | string {
    const source = (kinds: DataSource["kind"][], label = "Data source") =>
      selectField(label, el.source ?? "", this._sources(kinds), (v) => set({ ...el, source: v || undefined }));
    switch (el.type) {
      case "stream":
        return html`${entityField(this.hass, "Camera", el.camera_entity, ["camera"], (camera_entity) => set({ ...el, camera_entity }))}
          ${checkField("Muted", el.muted, (muted) => set({ ...el, muted }))}`;
      case "snapshot":
        return source(["snapshot"]);
      case "image":
        return html`${entityField(this.hass, "Image entity", el.image_entity, ["image"], (v) => set({ ...el, image_entity: v || undefined }))}
          ${textField("or URL", el.url, (v) => set({ ...el, url: v || undefined }))}`;
      case "text":
        return html`${source(["template"])}
          ${textField("or static text", el.text, (v) => set({ ...el, text: v || undefined }))}
          ${selectField("Style", el.style ?? "body", TEXT_STYLES, (style) => set({ ...el, style }))}`;
      case "tts":
        return html`${source(["template"], "Text to read")}
          ${textField("or static text", el.text, (v) => set({ ...el, text: v || undefined }))}`;
      case "entity":
        return entityField(this.hass, "Entity", el.entity_id, [], (entity_id) => set({ ...el, entity_id }));
      case "entity_list":
        return html`${source(["active_entities"])}
          ${textField("or entities (comma separated)", el.entity_ids?.join(", "), (raw) =>
            set({ ...el, entity_ids: raw ? raw.split(",").map((v) => v.trim()).filter(Boolean) : undefined }),
          )}`;
      case "countdown":
        return numberField("Seconds", el.seconds, (seconds) => set({ ...el, seconds }), { min: 1 });
      case "button":
        return selectField(
          "Action",
          el.action_id ?? "",
          [["", "—"], ...this.definition.actions.map((a): [string, string] => [a.id, a.label])],
          (action_id) => set({ ...el, action_id: action_id || undefined }),
        );
      default:
        return "";
    }
  }

  private _renderColumn(rowIndex: number, colIndex: number, column: Column, count: number): TemplateResult {
    const el = column.element;
    const set = (next: ScreenElement) => this._setColumn(rowIndex, colIndex, { ...column, element: next });
    const row = this._rows[rowIndex];
    return html`
      <div class="column">
        <div class="item-head">
          ${selectField("Element", el.type, ELEMENTS, (type) => set({ type }))}
          <span>
            ${iconButton("mdi:arrow-left", "Move left", () =>
              this._setRows(replaceAt(this._rows, rowIndex, { ...row, columns: moveAt(row.columns, colIndex, -1) })),
              { disabled: colIndex === 0 })}
            ${iconButton("mdi:arrow-right", "Move right", () =>
              this._setRows(replaceAt(this._rows, rowIndex, { ...row, columns: moveAt(row.columns, colIndex, 1) })),
              { disabled: colIndex === count - 1 })}
            ${iconButton("mdi:close", "Remove", () =>
              this._setRows(replaceAt(this._rows, rowIndex, { ...row, columns: removeAt(row.columns, colIndex) })),
              { disabled: count === 1 })}
          </span>
        </div>
        <div class="row">
          ${this._elementFields(el, set)}
          ${count > 1 ? numberField("Width", column.span ?? 1, (span) => this._setColumn(rowIndex, colIndex, { ...column, span }), { min: 1, step: 1 }) : ""}
        </div>
      </div>
    `;
  }

  protected override render() {
    const rows = this._rows;
    const info = SCREENS.find(([name]) => name === this._screen)!;
    return html`
      <div class="stack">
        <div class="row">
          ${SCREENS.map(
            ([name, label]) => html`<button class=${this._screen === name ? "primary" : ""} @click=${() => (this._screen = name)}>${label}</button>`,
          )}
        </div>
        <p class="hint">${info[2]} Rows are stacked from top to bottom; each row has 1 to 4 columns.</p>

        ${rows.map(
          (row, r) => html`
            <div class="item">
              <div class="item-head">
                <strong>Row ${r + 1}</strong>
                <span>
                  ${iconButton("mdi:arrow-up", "Move up", () => this._setRows(moveAt(rows, r, -1)), { disabled: r === 0 })}
                  ${iconButton("mdi:arrow-down", "Move down", () => this._setRows(moveAt(rows, r, 1)), { disabled: r === rows.length - 1 })}
                  ${iconButton("mdi:delete", "Remove row", () => this._setRows(removeAt(rows, r)))}
                </span>
              </div>
              <div class="row">
                ${numberField("Height (relative, empty: fit content)", row.height, (height) =>
                  this._setRows(replaceAt(rows, r, { ...row, height })), { min: 1 })}
              </div>
              <div class="columns">
                ${row.columns.map((column, c) => this._renderColumn(r, c, column, row.columns.length))}
              </div>
              ${row.columns.length < 4
                ? addMenu("Add column", ELEMENTS, (type) =>
                    this._setRows(replaceAt(rows, r, { ...row, columns: [...row.columns, { element: { type } }] })),
                  )
                : ""}
            </div>
          `,
        )}
        ${addMenu("Add row", ELEMENTS, (type) => this._setRows([...rows, { columns: [{ element: { type } }] }]))}
      </div>
    `;
  }

  static override styles = [
    sharedStyles,
    css`
      .columns {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }

      .column {
        flex: 1 1 260px;
        display: flex;
        flex-direction: column;
        gap: 8px;
        padding: 10px;
        border-radius: 6px;
        background: var(--secondary-background-color, #f5f5f5);
      }
    `,
  ];
}

customElements.define("cb-screens-section", CbScreensSection);
