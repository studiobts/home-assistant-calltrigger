// The call screen designer: blocks, phone, properties and layers, each in its
// own column. Blocks are dragged into the zones of the phone or into the
// layers tree; every change can be undone.

import { LitElement, css, html, nothing, type PropertyValues, type TemplateResult } from "lit";
import { form, selector } from "../components/form";
import type {
  Background,
  CallDefinition,
  Device,
  ElementType,
  HomeAssistant,
  Layout,
  Orientation,
  ScreenElement,
  ScreenName,
  Zone,
} from "../types";
import { BACKGROUND_TYPES, BLOCKS, SPEECH_RINGING_NOTE, SPEECH_SINGLE_NOTE, actionOf, blockInfo, canAdd, newBackground, newBlock, prune, screensOf } from "./blocks.ts";
import type { PhoneModel } from "./devices/devices.ts";
import {
  MAX_COLUMNS,
  ZONES,
  addRow,
  clearBlock,
  customLandscape,
  duplicateRow,
  fillColumn,
  findBlock,
  findRow,
  mainPage,
  moveRow,
  newId,
  placeInNewColumn,
  placeInNewRow,
  removeRow,
  setColumns,
  shiftBlock,
  shiftRow,
  updateBlock,
  updateRow,
  withMainPage,
  withNewIds,
} from "./model.ts";
import "./phone-picker";
import { ZONE_LABELS, phoneStyles, phoneView, shownLayout, type Selection } from "./preview";
import { backgroundForm, blockForm, setPerform, setScript } from "./properties";

type Drag = { kind: "new"; type: ElementType | "background" } | { kind: "move"; id: string } | { kind: "row"; id: string };

/** Where a drag in the layers tree lands. */
type Plan =
  | { kind: "zone"; zone: Zone; index: number }
  | { kind: "col"; row: string; index: number }
  | { kind: "slot"; row: string; col: number }
  | null;

const UNDO_LIMIT = 100;
const COALESCE_MS = 800;

const blockSummary = (d: CallDefinition, e: ScreenElement): string => {
  const detail =
    e.type === "button"
      ? actionOf(d, e)?.label
      : e.type === "text" || e.type === "tts"
        ? e.text
        : e.camera_entity || e.entity_id || e.image_entity || "";
  return `${blockInfo(e.type).label}${detail ? ` · ${detail}` : ""}`;
};

/** Before the first item whose middle is below the pointer. */
const indexIn = (items: Element[], e: DragEvent): number => {
  const i = items.findIndex((item) => {
    const r = item.getBoundingClientRect();
    return e.clientY < r.top + r.height / 2;
  });
  return i < 0 ? items.length : i;
};

const real = (items: Iterable<Element>): Element[] => [...items].filter((x) => !x.classList.contains("ghost"));

const inside = (el: Element, e: DragEvent): boolean => {
  const r = el.getBoundingClientRect();
  return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
};

export class CbDesigner extends LitElement {
  static override properties = {
    hass: { attribute: false },
    definition: { attribute: false },
    devices: { attribute: false },
    model: { attribute: false },
    phone: {},
    _screen: { state: true },
    _orientation: { state: true },
    _selection: { state: true },
    _room: { state: true },
    _plan: { state: true },
    _history: { state: true },
    _status: { state: true },
  };

  declare hass: HomeAssistant;
  declare definition: CallDefinition;
  declare devices: Device[];
  /** The phone model of the preview, and its selector value. */
  declare model: PhoneModel;
  declare phone: string;
  declare _screen: ScreenName;
  declare _orientation: Orientation;
  declare _selection: Selection;
  declare _room: { width: number; height: number };
  declare _plan: Plan;
  /** Sizes of the undo and redo stacks (for the buttons). */
  declare _history: [number, number];
  /** Announced to screen readers. */
  declare _status: string;

  private _undo: string[] = [];
  private _redo: string[] = [];
  private _lastKey = "";
  private _lastAt = 0;
  private _drag: Drag | null = null;
  private _resize = new ResizeObserver(([entry]) => {
    const { width, height } = entry.contentRect;
    if (width !== this._room.width || height !== this._room.height) this._room = { width, height };
  });

  constructor() {
    super();
    this._screen = "ringing";
    this._orientation = "portrait";
    this._selection = null;
    this._room = { width: 0, height: 0 };
    this._plan = null;
    this._history = [0, 0];
    this._status = "";
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this._resize.disconnect();
  }

  protected override firstUpdated(): void {
    this._resize.observe(this.renderRoot.querySelector(".fit")!);
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    if (!screensOf(this.definition).includes(this._screen)) this._screen = "ringing";
    // A selection that no longer exists (undo, another layout) goes.
    if ((changed.has("definition") || changed.has("_screen") || changed.has("_orientation")) && this._selection) {
      const { kind, id } = this._selection;
      const layout = this._layout();
      const exists =
        kind === "zone" || (kind === "background" ? !!layout.background : kind === "row" ? !!findRow(layout, id) : !!findBlock(layout, id));
      if (!exists) this._selection = null;
    }
  }

  // Definition and layout -------------------------------------------------

  private _layout(): Layout {
    return shownLayout(this.definition, this._screen, this._orientation).layout;
  }

  private get _editable(): boolean {
    return !shownLayout(this.definition, this._screen, this._orientation).automatic;
  }

  private _putLayout(d: CallDefinition, layout: Layout): CallDefinition {
    const screen = d.screens[this._screen];
    const page = mainPage(screen);
    const key = this._orientation === "landscape" && page.landscape ? "landscape" : "portrait";
    return { ...d, screens: { ...d.screens, [this._screen]: withMainPage(screen, { ...page, [key]: layout }) } };
  }

  private _layoutOf(d: CallDefinition): Layout {
    return shownLayout(d, this._screen, this._orientation).layout;
  }

  private _putElement = (d: CallDefinition, element: ScreenElement): CallDefinition =>
    this._putLayout(d, updateBlock(this._layoutOf(d), element.id, element));

  private _putBackground = (d: CallDefinition, background: Background | null): CallDefinition =>
    this._putLayout(d, { ...this._layoutOf(d), background });

  /** Apply a change; changes with the same key in a short time are undone together. */
  private _change(next: CallDefinition, key: string, status = ""): void {
    const now = Date.now();
    if (key !== this._lastKey || now - this._lastAt > COALESCE_MS) {
      this._undo.push(JSON.stringify(this.definition));
      if (this._undo.length > UNDO_LIMIT) this._undo.shift();
      this._redo = [];
    }
    this._lastKey = key;
    this._lastAt = now;
    this._emit(prune(next));
    if (status) this._status = status;
  }

  private _emit(definition: CallDefinition): void {
    // Now, not when the parent passes it back: `_history` may render first, and
    // the old values would reach the Home Assistant code editor, which reports
    // them as a change. The two values would then replace each other forever.
    this.definition = definition;
    this._history = [this._undo.length, this._redo.length];
    this.dispatchEvent(new CustomEvent("cb-definition-changed", { detail: definition, bubbles: true, composed: true }));
  }

  private _restore(from: string[], to: string[]): void {
    const previous = from.pop();
    if (!previous) return;
    to.push(JSON.stringify(this.definition));
    this._lastKey = "";
    this._emit(JSON.parse(previous));
  }

  private _select(kind: NonNullable<Selection>["kind"], id: string): void {
    this._selection = { kind, id };
  }

  // Editing ---------------------------------------------------------------

  /** A new block's element, with its data sources and actions added to `d`. */
  private _create(d: CallDefinition, type: ElementType): { d: CallDefinition; element: ScreenElement } {
    const block = newBlock(type);
    return {
      d: { ...d, data_sources: [...d.data_sources, ...block.sources], actions: [...d.actions, ...block.actions] },
      element: block.element,
    };
  }

  private _addBackground(type: Background["type"] = "snapshot"): void {
    const layout = this._layout();
    if (!layout.background) {
      const fresh = newBackground(type);
      const d = { ...this.definition, data_sources: [...this.definition.data_sources, ...fresh.sources] };
      this._change(this._putBackground(d, fresh.background), "background", "Background added");
    }
    this._select("background", "background");
  }

  /** Drop a dragged item: a new row, a new column of a row, or an empty column. */
  private _drop(plan: NonNullable<Plan>, drag: Drag): void {
    if (drag.kind === "new" && drag.type === "background") return this._addBackground();
    let d = this.definition;
    let layout = this._layout();
    if (drag.kind === "row") {
      if (plan.kind !== "zone") return;
      this._change(this._putLayout(d, moveRow(layout, drag.id, plan.zone, plan.index)), `row${Date.now()}`, "Row moved");
      this._select("row", drag.id);
      return;
    }
    let block: ScreenElement | string;
    if (drag.kind === "new") {
      const created = this._create(d, drag.type as ElementType);
      d = created.d;
      block = created.element;
    } else block = drag.id;
    try {
      layout =
        plan.kind === "zone"
          ? placeInNewRow(layout, plan.zone, plan.index, block)
          : plan.kind === "col"
            ? placeInNewColumn(layout, plan.row, plan.index, block)
            : fillColumn(layout, plan.row, plan.col, block);
    } catch (err) {
      this._status = (err as Error).message;
      return;
    }
    const id = typeof block === "string" ? block : block.id;
    const what = typeof block === "string" ? "Block moved" : `${blockInfo(block.type).label} added`;
    this._change(this._putLayout(d, layout), `drop${Date.now()}`, what);
    this._select("block", id);
  }

  private _addToZone(type: ElementType | "background"): void {
    if (!this._editable) return void (this._status = "Customize the landscape layout to edit it");
    if (type === "background") return this._addBackground();
    const layout = this._layout();
    const sel = this._selection;
    const zone: Zone =
      sel?.kind === "zone"
        ? (sel.id as Zone)
        : sel?.kind === "row"
          ? (findRow(layout, sel.id)?.zone ?? "middle")
          : sel?.kind === "block"
            ? (findBlock(layout, sel.id)?.zone ?? "middle")
            : "middle";
    this._drop({ kind: "zone", zone, index: layout.zones[zone].length }, { kind: "new", type });
  }

  private _layoutChange(layout: Layout, key: string, status = ""): void {
    this._change(this._putLayout(this.definition, layout), key, status);
  }

  private _rowAction(action: string, rowId: string): void {
    const layout = this._layout();
    switch (action) {
      case "select":
        return this._select("row", rowId);
      case "up":
      case "down":
        return this._layoutChange(shiftRow(layout, rowId, action === "up" ? -1 : 1), `rowmove${Date.now()}`);
      case "duplicate": {
        const copy = duplicateRow(layout, rowId);
        // The copied blocks get their own data sources and actions.
        this._change(this._ownCopies(this._putLayout(this.definition, copy.layout), copy.row.columns), "rowdup", "Row duplicated");
        return this._select("row", copy.row.id);
      }
      case "delete":
        this._layoutChange(removeRow(layout, rowId), `rowdel${Date.now()}`, "Row deleted. Undo is available.");
        this._selection = null;
    }
  }

  /** Copied blocks reference copies of the data sources and actions of the originals. */
  private _ownCopies(d: CallDefinition, cells: (ScreenElement | null)[]): CallDefinition {
    let next = d;
    for (const cell of cells) {
      if (!cell) continue;
      let element = cell;
      const source = next.data_sources.find((s) => s.id === cell.source);
      if (source) {
        const copy = { ...structuredClone(source), id: newId(`${source.kind}_`) };
        next = { ...next, data_sources: [...next.data_sources, copy] };
        element = { ...element, source: copy.id };
      }
      const action = next.actions.find((a) => a.id === cell.action_id);
      if (action) {
        const copy = { ...structuredClone(action), id: newId("action_") };
        next = { ...next, actions: [...next.actions, copy] };
        element = { ...element, action_id: copy.id };
      }
      next = this._putElement(next, element);
    }
    return next;
  }

  private _blockAction(action: string): void {
    const sel = this._selection;
    if (sel?.kind !== "block") return;
    const layout = this._layout();
    const place = findBlock(layout, sel.id);
    if (!place) return;
    switch (action) {
      case "left":
      case "right":
        return this._layoutChange(shiftBlock(layout, sel.id, action === "left" ? -1 : 1), `blockmove${Date.now()}`);
      case "duplicate": {
        const copy = withNewIds(place.element);
        const withCopy = placeInNewRow(layout, place.zone, place.index + 1, copy);
        this._change(this._ownCopies(this._putLayout(this.definition, withCopy), [copy]), "dup", "Block duplicated");
        return this._select("block", copy.id);
      }
      case "delete":
        this._layoutChange(clearBlock(layout, sel.id), `del${Date.now()}`, `${blockInfo(place.element.type).label} deleted, its column is empty. Undo is available.`);
        this._selection = null;
    }
  }

  private _landscape(custom: boolean): void {
    const screen = this.definition.screens[this._screen];
    const page = mainPage(screen);
    const next = withMainPage(screen, custom ? customLandscape(page) : { ...page, landscape: null });
    this._change(
      { ...this.definition, screens: { ...this.definition.screens, [this._screen]: next } },
      "landscape",
      custom ? "Landscape layout created from the portrait one" : "Landscape back to automatic",
    );
    this._selection = null;
  }

  // Events ----------------------------------------------------------------

  private _onClick(e: MouseEvent): void {
    const t = e.target as Element;
    const pick = <T extends HTMLElement>(selector: string) => t.closest<T>(selector);
    const palette = pick("[data-new]");
    if (palette) return this._addToZone(palette.dataset.new as ElementType);
    const rowAct = pick("[data-rowact]");
    if (rowAct) {
      const [action, rowId] = rowAct.dataset.rowact!.split(":");
      return this._rowAction(action, rowId);
    }
    const sel = pick("[data-sel]");
    if (sel) {
      const [kind, id] = sel.dataset.sel!.split(":");
      return this._select(kind as NonNullable<Selection>["kind"], id);
    }
    if (!this._editable || !t.closest(".screen")) return;
    const blk = pick("[data-blk]");
    if (blk) return this._select("block", blk.dataset.blk!);
    const slot = pick("[data-slot]");
    if (slot) return this._select("row", slot.dataset.slot!.split(":")[0]);
    const row = pick("[data-row]");
    if (row) return this._select("row", row.dataset.row!);
    const zone = pick("[data-zone]");
    if (zone) return this._select("zone", zone.dataset.zone!);
    this._select("background", "background");
  }

  private _onKeyDown(e: KeyboardEvent): void {
    const typing = /INPUT|TEXTAREA|SELECT/.test((e.composedPath()[0] as Element)?.tagName ?? "");
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !typing) {
      e.preventDefault();
      if (e.shiftKey) this._restore(this._redo, this._undo);
      else this._restore(this._undo, this._redo);
      return;
    }
    const t = e.target as HTMLElement;
    if ((e.key === "Enter" || e.key === " ") && (t.dataset.blk || t.dataset.slot)) {
      e.preventDefault();
      if (t.dataset.blk) this._select("block", t.dataset.blk);
      else this._select("row", t.dataset.slot!.split(":")[0]);
    }
    if ((e.key === "Delete" || e.key === "Backspace") && !typing && this._selection?.kind === "block" && this._editable) {
      this._blockAction("delete");
    }
  }

  private _onDragStart(e: DragEvent): void {
    const t = e.target as Element;
    const pick = (selector: string) => t.closest<HTMLElement>(selector);
    const palette = pick("[data-new]");
    const block = pick("[data-blk]");
    const rowDrag = pick("[data-rowdrag]");
    const layer = pick("[data-ldrag]");
    if (!palette && !block && !rowDrag && !layer) return;
    if (!this._editable) {
      e.preventDefault();
      this._status = "Customize the landscape layout to edit it";
      return;
    }
    if (palette) this._drag = { kind: "new", type: palette.dataset.new as ElementType | "background" };
    else if (rowDrag) this._drag = { kind: "row", id: rowDrag.dataset.rowdrag! };
    else if (layer) {
      const [kind, id] = layer.dataset.ldrag!.split(":");
      this._drag = kind === "row" ? { kind: "row", id } : { kind: "move", id };
      requestAnimationFrame(() => layer.closest("li")?.classList.add("dragsrc"));
    } else this._drag = { kind: "move", id: block!.dataset.blk! };
    e.dataTransfer!.effectAllowed = "move";
    e.dataTransfer!.setData("text/plain", "block");
    requestAnimationFrame(() => this.toggleAttribute("dragging", true));
  }

  private _onDragEnd(): void {
    this._drag = null;
    this._plan = null;
    this.toggleAttribute("dragging", false);
    this.renderRoot.querySelectorAll(".over, .dragsrc").forEach((x) => x.classList.remove("over", "dragsrc"));
  }

  /** Target of a drag over the layers tree (see the prototype rules in the spec). */
  private _planFor(e: DragEvent): Plan {
    const drag = this._drag!;
    const t = e.target as Element;
    const tree = this.renderRoot.querySelector(".layers")!;
    if (!tree.contains(t) || (drag.kind === "new" && drag.type === "background")) return null;
    const ghost = tree.querySelector(".ghost");
    // Over the placeholder: it stays where it is.
    if (ghost && inside(ghost, e)) return this._plan;
    const zoneLi = t.closest<HTMLElement>("[data-zoneli]");
    if (!zoneLi) return null;
    const zone = zoneLi.dataset.zoneli as Zone;
    const rowLis = real(zoneLi.querySelectorAll(":scope > ul > [data-rowli]"));
    const inZone: Plan = { kind: "zone", zone, index: indexIn(rowLis, e) };
    if (drag.kind === "row") return inZone;
    const slot = t.closest<HTMLElement>("[data-lslot]");
    if (slot) {
      const [row, col] = slot.dataset.lslot!.split(":");
      return { kind: "slot", row, col: Number(col) };
    }
    const layout = this._layout();
    const intoRow = (rowLi: HTMLElement, index: number): Plan => {
      const row = findRow(layout, rowLi.dataset.rowli!)!.row;
      const sameRow = drag.kind === "move" && row.columns.some((c) => c?.id === drag.id);
      return row.columns.length >= MAX_COLUMNS && !sameRow ? null : { kind: "col", row: row.id, index };
    };
    const rowUl = t.closest("[data-rowli] > ul");
    if (rowUl) return intoRow(rowUl.parentElement as HTMLElement, indexIn(real(rowUl.children), e));
    const head = t.closest("[data-rowli] > button");
    if (head) {
      const rowLi = head.parentElement as HTMLElement;
      const r = head.getBoundingClientRect();
      return e.clientY < r.top + r.height / 2 ? { kind: "zone", zone, index: Number(rowLi.dataset.index) } : intoRow(rowLi, 0);
    }
    if (t.closest("[data-zoneli] > button")) return { kind: "zone", zone, index: 0 };
    return inZone;
  }

  private _phoneTarget(e: DragEvent): HTMLElement | null {
    const target = (e.target as Element).closest<HTMLElement>("[data-dz],[data-slot]");
    if (!target || (this._drag?.kind === "row" && target.dataset.slot)) return null;
    return target;
  }

  private _onDragOver(e: DragEvent): void {
    if (!this._drag) return;
    const plan = this._planFor(e);
    if (JSON.stringify(plan) !== JSON.stringify(this._plan)) this._plan = plan;
    if (plan) return e.preventDefault();
    const target = this._phoneTarget(e);
    const onScreen = !!(e.target as Element).closest(".screen");
    if (target || (onScreen && this._drag.kind === "new" && this._drag.type === "background")) e.preventDefault();
    this.renderRoot.querySelectorAll(".over").forEach((x) => x !== target && x.classList.remove("over"));
    target?.classList.add("over");
  }

  private _onDrop(e: DragEvent): void {
    const drag = this._drag;
    if (!drag) return;
    e.preventDefault();
    const plan = this._plan;
    this._onDragEnd();
    if (plan) return this._drop(plan, drag);
    if (drag.kind === "new" && drag.type === "background") return this._addBackground();
    const target = this._phoneTarget(e);
    if (!target) return;
    if (target.dataset.dz) {
      const [zone, index] = target.dataset.dz.split(":");
      this._drop({ kind: "zone", zone: zone as Zone, index: Number(index) }, drag);
    } else {
      const [row, col] = target.dataset.slot!.split(":");
      this._drop({ kind: "slot", row, col: Number(col) }, drag);
    }
  }

  // Rendering -------------------------------------------------------------

  protected override render() {
    const editable = this._editable;
    const [undo, redo] = this._history;
    const land = this._orientation === "landscape";
    return html`
      <div
        class="designer"
        @click=${this._onClick}
        @keydown=${this._onKeyDown}
        @dragstart=${this._onDragStart}
        @dragend=${this._onDragEnd}
        @dragover=${this._onDragOver}
        @drop=${this._onDrop}
      >
        <section class="col palette" aria-label="Blocks">
          <h3>Blocks</h3>
          <p class="hint">Drag a block into the phone or into Layers, or click it to add it.</p>
          <div class="blocks">
            ${BLOCKS.filter((b) => canAdd(b.type, this._screen)).map(
              (b) => html`<button class="pblock" draggable="true" data-new=${b.type}><ha-icon icon=${b.icon}></ha-icon>${b.label}</button>`,
            )}
            <button class="pblock" draggable="true" data-new="background"><ha-icon icon="mdi:image-area"></ha-icon>Background</button>
          </div>
        </section>

        <section class="col stage" aria-label="Phone">
          <div class="toolbar">
            ${this.definition.options.single_screen
              ? nothing
              : html`<div class="seg" role="group" aria-label="Screen">
                  ${screensOf(this.definition).map(
                    (s) => html`<button aria-pressed=${this._screen === s} @click=${() => (this._screen = s)}>${s === "ringing" ? "Ringing" : "Active call"}</button>`,
                  )}
                </div>`}
            <div class="seg" role="group" aria-label="Orientation">
              ${(["portrait", "landscape"] as const).map(
                (o) => html`<button aria-pressed=${this._orientation === o} @click=${() => (this._orientation = o)}>${o === "portrait" ? "Portrait" : "Landscape"}</button>`,
              )}
            </div>
            <cb-phone-picker .hass=${this.hass} .devices=${this.devices} .value=${this.phone}></cb-phone-picker>
            <div class="seg">
              <button ?disabled=${!undo} title="Undo (Ctrl+Z)" aria-label="Undo" @click=${() => this._restore(this._undo, this._redo)}>
                <ha-icon icon="mdi:undo"></ha-icon>
              </button>
              <button ?disabled=${!redo} title="Redo (Ctrl+Shift+Z)" aria-label="Redo" @click=${() => this._restore(this._redo, this._undo)}>
                <ha-icon icon="mdi:redo"></ha-icon>
              </button>
            </div>
          </div>
          ${land
            ? html`<div class="banner">
                ${editable
                  ? html`<span>Custom landscape layout.</span><button @click=${() => this._landscape(false)}>Back to automatic</button>`
                  : html`<span>Automatic: background full screen, the zones of the portrait layout in a side column.</span>
                      <button class="primary" @click=${() => this._landscape(true)}>Customize landscape</button>`}
              </div>`
            : nothing}
          <div class="fit">
            ${this.model && this._room.width
              ? phoneView({
                  hass: this.hass,
                  definition: this.definition,
                  model: this.model,
                  screen: this._screen,
                  orientation: this._orientation,
                  room: this._room,
                  editable: true,
                  selection: this._selection,
                })
              : nothing}
          </div>
          <div class="caption">${this.model?.name} · ${land ? this.model?.screen.height_dp : this.model?.screen.width_dp}×${land ? this.model?.screen.width_dp : this.model?.screen.height_dp} dp</div>
        </section>

        <section class="col props" aria-label="Properties">
          <h3>Properties</h3>
          ${this._renderProperties()}
        </section>

        <section class="col" aria-label="Layers">
          <h3>Layers</h3>
          ${this._renderLayers()}
        </section>
        <div class="sr" role="status" aria-live="polite">${this._status}</div>
      </div>
    `;
  }

  private _renderProperties(): TemplateResult {
    if (!this._editable) {
      return html`<p class="hint">The automatic landscape layout comes from the portrait one. Choose "Customize landscape" to change it.</p>`;
    }
    const layout = this._layout();
    const sel = this._selection;
    if (sel?.kind === "background") {
      const background = layout.background;
      if (!background) {
        return html`<p class="hint"><b>Background</b> · full screen behind the zones, shown whole with a blurred copy around it.</p>
          <div class="acts">
            ${BACKGROUND_TYPES.map(([type, label]) => html`<button @click=${() => this._addBackground(type)}>${label}</button>`)}
          </div>`;
      }
      const f = backgroundForm(this.definition, background, this._putBackground);
      return html`<p class="hint"><b>Background</b> · full screen behind the zones, shown whole with a blurred copy around it.</p>
        ${form(this.hass, f.schema, f.data, f.labels, (v) => this._change(f.apply(v), "background"), f.helpers)}
        <div class="acts">
          <button class="danger" @click=${() => this._change(this._putBackground(this.definition, null), "background", "Background removed")}>
            Remove the background
          </button>
        </div>`;
    }
    if (sel?.kind === "zone") {
      const zone = sel.id as Zone;
      const where = { top: "under the call name", middle: "centred in the free space, scrolling if it does not fit", bottom: "above the call buttons" }[zone];
      return html`<p class="hint"><b>${ZONE_LABELS[zone]} zone</b> · ${where}. ${layout.zones[zone].length} row(s).</p>
        <h4>Add an empty row</h4>
        <div class="acts">
          ${[1, 2, 3, 4].map(
            (n) => html`<button
              @click=${() => {
                const added = addRow(layout, zone, n);
                this._layoutChange(added.layout, `addrow${Date.now()}`, "Empty row added");
                this._select("row", added.row.id);
              }}
            >
              ${n} column${n > 1 ? "s" : ""}
            </button>`,
          )}
        </div>`;
    }
    if (sel?.kind === "row") {
      const place = findRow(layout, sel.id);
      if (!place) return html``;
      const used = place.row.columns.filter((c) => c).length;
      const canDuplicate = place.row.columns.every((c) => !c || canAdd(c.type, this._screen));
      const schema = [
        { name: "zone", selector: { select: { mode: "dropdown", options: ZONES.map((z) => ({ value: z, label: ZONE_LABELS[z] })) } } },
        {
          name: "columns",
          selector: {
            select: {
              mode: "dropdown",
              options: [1, 2, 3, 4].map((n) => ({ value: String(n), label: String(n), disabled: n < used })),
            },
          },
        },
        {
          name: "valign",
          selector: { select: { mode: "dropdown", options: [{ value: "top", label: "Top" }, { value: "center", label: "Centre" }, { value: "bottom", label: "Bottom" }] } },
        },
      ];
      const data = { zone: place.zone, columns: String(place.row.columns.length), valign: place.row.valign };
      return html`<p class="hint"><b>Row ${place.index + 1}</b> · ${ZONE_LABELS[place.zone]} zone</p>
        ${form(
          this.hass,
          schema,
          data,
          { zone: "Zone", columns: "Columns", valign: "Blocks aligned" },
          (v) => {
            let next = layout;
            if (v.zone !== place.zone) next = moveRow(next, place.row.id, v.zone, next.zones[v.zone as Zone].length);
            if (Number(v.columns) !== place.row.columns.length) next = setColumns(next, place.row.id, Number(v.columns));
            if (v.valign !== place.row.valign) next = updateRow(next, place.row.id, { valign: v.valign });
            this._layoutChange(next, `row:${place.row.id}`);
          },
          { columns: "Fewer columns than blocks: move or delete blocks first." },
        )}
        <div class="acts">
          <button @click=${() => this._rowAction("up", place.row.id)}>Move up</button>
          <button @click=${() => this._rowAction("down", place.row.id)}>Move down</button>
          <button ?disabled=${!canDuplicate} @click=${() => this._rowAction("duplicate", place.row.id)}>Duplicate</button>
          <button class="danger" @click=${() => this._rowAction("delete", place.row.id)}>Delete row</button>
        </div>`;
    }
    const place = sel?.kind === "block" ? findBlock(layout, sel.id) : null;
    if (!place) {
      return html`<p class="hint">Select a block, a row or a zone in the phone or in Layers.</p>
        <div class="acts"><button @click=${() => this._select("background", "background")}>${layout.background ? "Edit" : "Add"} the background</button></div>`;
    }
    const element = place.element;
    const f = blockForm(this.definition, element, this._putElement);
    // Only a speech saved on the ringing screen by an earlier version.
    const addable = canAdd(element.type, this._screen);
    const action = element.type === "button" ? actionOf(this.definition, element) : undefined;
    return html`
      <p class="hint"><b>${blockInfo(element.type).label}</b> · ${ZONE_LABELS[place.zone]} zone, row ${place.index + 1}, column ${place.column + 1}</p>
      ${addable ? nothing : html`<p class="hint">${this.definition.options.single_screen ? SPEECH_SINGLE_NOTE : SPEECH_RINGING_NOTE}</p>`}
      ${form(this.hass, f.schema, f.data, f.labels, (v) => this._change(f.apply(v), `block:${element.id}`), f.helpers)}
      ${action?.kind === "perform"
        ? html`<h4>Action</h4>
            <p class="hint">
              The Home Assistant action performed by the button, with the permissions of the user of the phone, as
              the "Perform action" of a dashboard button. For more steps, delays or conditions, use a script.
            </p>
            ${selector<Record<string, unknown> | undefined>(
              this.hass,
              { ui_action: { actions: ["perform-action"] } },
              { action: "perform-action", ...(action.perform ?? { perform_action: "" }) },
              (value) => this._change(setPerform(this.definition, element, value), `perform:${element.id}`),
            )}`
        : nothing}
      ${action?.kind === "script"
        ? html`<h4>Script</h4>
            <p class="hint">
              The Home Assistant script started by the button, with the permissions of the user of the phone. It
              receives the variables <code>code</code> (typed in the app) and <code>call</code>. Its mode (single,
              parallel, queued) and traces are the ones of Home Assistant.
              <a href="/config/script/edit/new" target="_blank" rel="noreferrer">Create a script</a>
            </p>
            ${selector<string>(this.hass, { entity: { domain: "script" } }, action.script ?? "", (script) =>
              this._change(setScript(this.definition, element, script), `script:${element.id}`),
            )}`
        : nothing}
      <h4>Place</h4>
      ${form(
        this.hass,
        [{ name: "span", selector: { select: { mode: "dropdown", options: [1, 2, 3].map((n) => ({ value: String(n), label: `${n}×` })) } } }],
        { span: String(element.span ?? 1) },
        { span: "Width in the row" },
        (v) => this._change(this._putElement(this.definition, { ...element, span: Number(v.span) }), `span:${element.id}`),
      )}
      <div class="acts">
        <button @click=${() => this._blockAction("left")}><ha-icon icon="mdi:arrow-left"></ha-icon>Left</button>
        <button @click=${() => this._blockAction("right")}>Right<ha-icon icon="mdi:arrow-right"></ha-icon></button>
        <button @click=${() => this._select("row", place.row.id)}>Row settings</button>
      </div>
      <div class="acts">
        <button ?disabled=${!addable} @click=${() => this._blockAction("duplicate")}>Duplicate</button>
        <button class="danger" @click=${() => this._blockAction("delete")}>Delete</button>
      </div>
    `;
  }

  private _layerButton(kind: NonNullable<Selection>["kind"], id: string, icon: string, label: string, draggable: boolean) {
    const current = this._selection?.kind === kind && this._selection.id === id;
    return html`<button
      data-sel="${kind}:${id}"
      aria-current=${current ? "true" : "false"}
      ?disabled=${!this._editable}
      draggable=${draggable && this._editable ? "true" : "false"}
      data-ldrag=${draggable ? `${kind}:${id}` : nothing}
    >
      <ha-icon icon=${icon}></ha-icon><span>${label}</span>
    </button>`;
  }

  private _ghost(): TemplateResult<1> {
    const drag = this._drag;
    const plan = this._plan;
    const item = (icon: string, label: string) => html`<button tabindex="-1"><ha-icon icon=${icon}></ha-icon><span>${label}</span></button>`;
    if (drag?.kind === "row") {
      const row = findRow(this._layout(), drag.id)?.row;
      return html`<li class="ghost">${item("mdi:table-row", `Row · ${row?.columns.length ?? 1} column(s)`)}</li>`;
    }
    const block =
      drag?.kind === "move"
        ? findBlock(this._layout(), drag.id)?.element
        : undefined;
    const [icon, label] = block
      ? [blockInfo(block.type).icon, blockSummary(this.definition, block)]
      : drag?.kind === "new" && drag.type !== "background"
        ? [blockInfo(drag.type).icon, blockInfo(drag.type).label]
        : ["mdi:help", ""];
    return plan?.kind === "zone"
      ? html`<li class="ghost">${item("mdi:table-row", "New row · 1 column")}<ul><li>${item(icon, label)}</li></ul></li>`
      : html`<li class="ghost">${item(icon, label)}</li>`;
  }

  private _renderLayers(): TemplateResult {
    const layout = this._layout();
    const d = this.definition;
    const plan = this._plan;
    const ghost = this._ghost();
    const backgroundLabel = layout.background
      ? `Background · ${BACKGROUND_TYPES.find(([t]) => t === layout.background!.type)![1]}`
      : "";
    return html`<ul class="layers">
      ${this._editable ? nothing : html`<li class="muted">Automatic landscape: the layers are those of the portrait layout.</li>`}
      ${layout.background ? html`<li>${this._layerButton("background", "background", "mdi:image-area", backgroundLabel, false)}</li>` : nothing}
      ${ZONES.map((zone) => {
        const rows = layout.zones[zone];
        const items = rows.map((row, index) => {
          const columns = row.columns.map((cell, column) =>
            cell
              ? html`<li data-blockli=${cell.id}>${this._layerButton("block", cell.id, blockInfo(cell.type).icon, blockSummary(d, cell), true)}</li>`
              : plan?.kind === "slot" && plan.row === row.id && plan.col === column
                ? html`<li class="ghost-fill" data-lslot="${row.id}:${column}">${ghost}</li>`
                : html`<li class="muted" data-lslot="${row.id}:${column}">Empty column</li>`,
          );
          if (plan?.kind === "col" && plan.row === row.id) columns.splice(plan.index, 0, ghost);
          return html`<li data-rowli=${row.id} data-zone=${zone} data-index=${index}>
            ${this._layerButton("row", row.id, "mdi:table-row", `Row ${index + 1} · ${row.columns.length} column${row.columns.length > 1 ? "s" : ""}`, true)}
            <ul>${columns}</ul>
          </li>`;
        });
        if (plan?.kind === "zone" && plan.zone === zone) items.splice(plan.index, 0, ghost);
        return html`<li data-zoneli=${zone}>
          ${this._layerButton("zone", zone, "mdi:view-split-horizontal", `${ZONE_LABELS[zone]} zone`, false)}
          <ul>${items.length ? items : html`<li class="muted" data-emptyzone=${zone}>No rows</li>`}</ul>
        </li>`;
      })}
    </ul>`;
  }

  static override styles = [
    phoneStyles,
    css`
      :host {
        display: block;
        height: 100%;
        min-height: 0;
      }
      .designer {
        display: grid;
        grid-template-columns: minmax(150px, 180px) minmax(320px, 1fr) minmax(260px, 320px) minmax(220px, 260px);
        gap: 12px;
        height: 100%;
        min-height: 0;
      }
      .col {
        min-height: 0;
        overflow: auto;
        background: var(--card-background-color);
        border: 1px solid var(--divider-color);
        border-radius: 12px;
        padding: 12px;
      }
      h3 {
        margin: 0 0 8px;
        font-size: 15px;
        font-weight: 500;
      }
      h4 {
        margin: 16px 0 6px;
        font-size: 14px;
        font-weight: 500;
      }
      .hint {
        color: var(--secondary-text-color);
        font-size: 13px;
        margin: 0 0 10px;
      }
      button {
        font: inherit;
        font-size: 13px;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 6px 10px;
        border-radius: 8px;
        border: 1px solid var(--divider-color);
        background: var(--card-background-color);
        color: var(--primary-text-color);
        cursor: pointer;
        --mdc-icon-size: 18px;
      }
      button:hover:not(:disabled) {
        border-color: var(--primary-color);
      }
      button:disabled {
        opacity: 0.5;
        cursor: default;
      }
      button:focus-visible {
        outline: 2px solid var(--primary-color);
        outline-offset: 1px;
      }
      button.primary {
        background: var(--primary-color);
        border-color: var(--primary-color);
        color: var(--text-primary-color, #fff);
      }
      button.danger {
        color: var(--error-color);
      }
      .blocks {
        display: grid;
        gap: 6px;
      }
      .pblock {
        justify-content: flex-start;
        cursor: grab;
      }
      .stage {
        display: flex;
        flex-direction: column;
        gap: 10px;
        overflow: hidden;
      }
      .toolbar {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        align-items: center;
      }
      .seg {
        display: inline-flex;
      }
      .seg button {
        border-radius: 0;
      }
      .seg button:first-child {
        border-radius: 8px 0 0 8px;
      }
      .seg button:last-child {
        border-radius: 0 8px 8px 0;
      }
      .seg button + button {
        border-left-width: 0;
      }
      .seg button[aria-pressed="true"] {
        background: var(--primary-color);
        border-color: var(--primary-color);
        color: var(--text-primary-color, #fff);
      }
      .banner {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        align-items: center;
        justify-content: space-between;
        font-size: 13px;
        padding: 8px 10px;
        border-radius: 8px;
        background: var(--secondary-background-color);
      }
      .fit {
        flex: 1;
        min-height: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        overflow: hidden;
      }
      .caption {
        text-align: center;
        font-size: 12px;
        color: var(--secondary-text-color);
      }
      .acts {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        margin-top: 10px;
      }
      .layers,
      .layers ul {
        list-style: none;
        margin: 0;
        padding: 0;
      }
      .layers ul {
        padding-left: 14px;
      }
      .layers li {
        margin: 2px 0;
      }
      .layers button {
        width: 100%;
        justify-content: flex-start;
        border-color: transparent;
        padding: 4px 6px;
        text-align: left;
      }
      .layers button span {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .layers button[aria-current="true"] {
        border-color: var(--primary-color);
        background: rgba(var(--rgb-primary-color, 3, 169, 244), 0.12);
      }
      .layers button[draggable="true"] {
        cursor: grab;
      }
      .layers .muted {
        color: var(--secondary-text-color);
        font-size: 12px;
        padding: 3px 6px;
      }
      .layers .ghost,
      .layers .ghost-fill > .ghost {
        opacity: 0.5;
        pointer-events: none;
      }
      .layers .ghost button {
        border: 1px dashed var(--primary-color);
      }
      .layers .dragsrc {
        opacity: 0.4;
      }
      :host([dragging]) .slot {
        background: rgba(79, 195, 247, 0.12);
      }
      :host([dragging]) .dz {
        height: 14px;
        background: rgba(79, 195, 247, 0.15);
      }
      :host([dragging]) .dz.over {
        height: 26px;
        background: rgba(79, 195, 247, 0.55);
      }
      .sr {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip: rect(0 0 0 0);
      }
    `,
  ];
}

customElements.define("cb-designer", CbDesigner);
