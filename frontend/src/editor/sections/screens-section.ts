// Step 6: screen layout as rows of 1-4 columns. The drag & drop builder will
// edit the same structure later.

import { css, html, type TemplateResult } from "lit";
import { form, options, type FieldSchema, type FormData } from "../../components/form";
import { iconButton } from "../../components/fields";
import { sharedStyles } from "../../styles";
import type { Background, Column, DataSource, ElementType, Row, Screen, ScreenElement, ScreenName } from "../../types";
import { moveAt, removeAt, replaceAt } from "../../utils";
import { SectionBase } from "../section-base";

export const ELEMENTS: readonly (readonly [ElementType, string])[] = [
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

const TEXT_STYLES = options([
  ["title", "Title"],
  ["body", "Body"],
  ["warning", "Warning"],
]);

export const SCREENS: readonly (readonly [ScreenName, string, string])[] = [
  ["ringing", "Ringing", "Shown while the phone rings, before the answer."],
  ["active", "Active call", "Shown after the answer."],
];

const BACKGROUNDS = options([
  ["none", "None"],
  ["stream", "Live stream (Pro)"],
  ["snapshot", "Snapshot"],
  ["image", "Image"],
]);

const LABELS = {
  type: "Element",
  background: "Background",
  camera_entity: "Camera",
  muted: "Muted",
  source: "Data source",
  image_entity: "Image entity",
  url: "or image URL",
  text: "Static text",
  style: "Style",
  entity_id: "Entity",
  entity_ids: "Entities",
  seconds: "Seconds",
  action_id: "Action",
  span: "Width",
  height: "Height",
};

const HELPERS = {
  background:
    "Shown full screen behind the rows, whole, with a blurred copy filling the free space. In landscape the background takes the whole screen.",
  text: "Used when no data source is chosen.",
  height: "Share of the free space. Empty: fit the content.",
  span: "Share of the row width.",
};

export class CbScreensSection extends SectionBase {
  static override properties = { ...SectionBase.properties, _screen: { state: true } };

  declare _screen: ScreenName;

  constructor() {
    super();
    this._screen = "ringing";
  }

  private get _current(): Screen {
    return this.definition.screens[this._screen] ?? { rows: [] };
  }

  private get _rows(): Row[] {
    return this._current.rows;
  }

  private _setScreen(screen: Screen): void {
    this.patch({ screens: { ...this.definition.screens, [this._screen]: screen } });
  }

  private _setRows(rows: Row[]): void {
    this._setScreen({ ...this._current, rows });
  }

  private _onBackground(v: FormData): void {
    const { background: type, ...fields } = v;
    const { background: _previous, ...screen } = this._current;
    if (type === "none") {
      this._setScreen(screen);
      return;
    }
    // A new type starts from an empty background.
    const next: Background = type !== _previous?.type ? { type } : ({ ...fields, type } as Background);
    this._setScreen({ ...screen, background: next });
  }

  private _renderBackground(): TemplateResult {
    const background = this._current.background;
    const fields = background
      ? this._elementSchema({ type: background.type }, 1).filter((f) => f.name !== "type")
      : [];
    return html`
      <div class="item">
        ${form(
          this.hass,
          [{ name: "background", required: true, selector: { select: { mode: "dropdown", options: BACKGROUNDS } } }, ...fields],
          { ...background, background: background?.type ?? "none" },
          LABELS,
          (v) => this._onBackground(v),
          HELPERS,
        )}
      </div>
    `;
  }

  private _setRow(index: number, row: Row): void {
    this._setRows(replaceAt(this._rows, index, row));
  }

  /** Data sources of the given kinds, as select options. */
  private _sources(kinds: DataSource["kind"][]) {
    return options(
      this.definition.data_sources.filter((s) => kinds.includes(s.kind)).map((s) => [s.id, s.id] as const),
    );
  }

  private _elementSchema(element: ScreenElement, columns: number): FieldSchema[] {
    const source = (kinds: DataSource["kind"][]): FieldSchema => ({
      name: "source",
      selector: { select: { mode: "dropdown", options: this._sources(kinds) } },
    });
    const byType: Partial<Record<ElementType, FieldSchema[]>> = {
      stream: [
        { name: "camera_entity", required: true, selector: { entity: { filter: { domain: "camera" } } } },
        { name: "muted", selector: { boolean: {} } },
      ],
      snapshot: [{ ...source(["snapshot"]), required: true }],
      image: [
        { name: "image_entity", selector: { entity: { filter: { domain: "image" } } } },
        { name: "url", selector: { text: { type: "url" } } },
      ],
      text: [
        source(["template"]),
        { name: "text", selector: { text: {} } },
        { name: "style", selector: { select: { mode: "dropdown", options: TEXT_STYLES } } },
      ],
      tts: [source(["template"]), { name: "text", selector: { text: {} } }],
      entity: [{ name: "entity_id", required: true, selector: { entity: {} } }],
      entity_list: [source(["active_entities"]), { name: "entity_ids", selector: { entity: { multiple: true } } }],
      countdown: [{ name: "seconds", required: true, selector: { number: { min: 1, max: 3600, mode: "box" } } }],
      button: [
        {
          name: "action_id",
          required: true,
          selector: {
            select: {
              mode: "dropdown",
              options: this.definition.actions.map((a) => ({ value: a.id, label: a.label })),
            },
          },
        },
      ],
    };
    return [
      { name: "type", required: true, selector: { select: { mode: "dropdown", options: options(ELEMENTS) } } },
      ...(byType[element.type] ?? []),
      ...(columns > 1 ? [{ name: "span", selector: { number: { min: 1, max: 4, mode: "box" } } }] : []),
    ];
  }

  private _onElement(rowIndex: number, colIndex: number, column: Column, v: FormData): void {
    const { span, ...element } = v;
    // A new type starts from an empty element.
    const next: ScreenElement =
      element.type !== column.element.type ? { type: element.type } : (element as ScreenElement);
    const row = this._rows[rowIndex];
    this._setRow(rowIndex, {
      ...row,
      columns: replaceAt(row.columns, colIndex, { element: next, ...(span ? { span } : {}) }),
    });
  }

  private _renderColumn(rowIndex: number, colIndex: number, column: Column, count: number): TemplateResult {
    const row = this._rows[rowIndex];
    const setColumns = (columns: Column[]) => this._setRow(rowIndex, { ...row, columns });
    return html`
      <div class="column">
        <div class="item-head">
          <span class="muted">Column ${colIndex + 1}</span>
          <span>
            ${iconButton("mdi:arrow-left", "Move left", () => setColumns(moveAt(row.columns, colIndex, -1)), { disabled: colIndex === 0 })}
            ${iconButton("mdi:arrow-right", "Move right", () => setColumns(moveAt(row.columns, colIndex, 1)), { disabled: colIndex === count - 1 })}
            ${iconButton("mdi:close", "Remove column", () => setColumns(removeAt(row.columns, colIndex)), { disabled: count === 1 })}
          </span>
        </div>
        ${form(
          this.hass,
          this._elementSchema(column.element, count),
          { ...column.element, span: column.span },
          LABELS,
          (v) => this._onElement(rowIndex, colIndex, column, v),
          HELPERS,
        )}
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
            ([name, label]) =>
              html`<button class=${this._screen === name ? "primary" : ""} @click=${() => (this._screen = name)}>${label}</button>`,
          )}
        </div>
        <p class="hint">${info[2]} Rows are stacked from top to bottom; each row has 1 to 4 columns.</p>
        ${this._renderBackground()}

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
              ${form(
                this.hass,
                [{ name: "height", selector: { number: { min: 1, max: 10, mode: "box" } } }],
                { height: row.height },
                LABELS,
                (v) => this._setRow(r, { ...row, height: v.height || undefined }),
                HELPERS,
              )}
              <div class="columns">
                ${row.columns.map((column, c) => this._renderColumn(r, c, column, row.columns.length))}
              </div>
              ${row.columns.length < 4
                ? html`<button @click=${() => this._setRow(r, { ...row, columns: [...row.columns, { element: { type: "text" } }] })}>
                    <ha-icon icon="mdi:plus"></ha-icon>Add column
                  </button>`
                : ""}
            </div>
          `,
        )}
        <div class="row">
          <button @click=${() => this._setRows([...rows, { columns: [{ element: { type: "text" } }] }])}>
            <ha-icon icon="mdi:plus"></ha-icon>Add row
          </button>
        </div>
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
        flex: 1 1 280px;
        display: flex;
        flex-direction: column;
        gap: 8px;
        padding: 10px;
        border-radius: 8px;
        background: var(--secondary-background-color, #f5f5f5);
      }
    `,
  ];
}

customElements.define("cb-screens-section", CbScreensSection);
