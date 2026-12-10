// Editing operations of the designer on a layout: zones holding rows, rows
// holding 1 to 4 columns, each empty (null) or with one element.
// Every operation returns a new layout and leaves its argument untouched.

import type { Cell, Layout, Row, Screen, ScreenElement, ScreenLayouts, ScreenPage, VAlign, Zone } from "../types";

export const ZONES: readonly Zone[] = ["top", "middle", "bottom"];
export const MAX_COLUMNS = 4;

export const newId = (prefix: string): string => `${prefix}${Math.random().toString(36).slice(2, 10)}`;

export const newRow = (columns: Cell[], valign: VAlign = "center"): Row => ({ id: newId("r"), valign, columns });

export const emptyLayout = (): Layout => ({ background: null, zones: { top: [], middle: [], bottom: [] } });

/** A screen with one page, its main one. */
export const singlePage = (portrait: Layout, landscape: Layout | null = null): Screen => {
  const id = newId("p");
  return { main: id, pages: [{ id, portrait, landscape }] };
};

/** The page the call opens on. */
export const mainPage = (screen: Screen): ScreenPage => screen.pages.find((page) => page.id === screen.main)!;

/** The screen with its main page replaced. */
export const withMainPage = (screen: Screen, page: ScreenLayouts): Screen => ({
  ...screen,
  pages: screen.pages.map((p) => (p.id === screen.main ? { ...page, id: p.id } : p)),
});

export interface RowPlace {
  zone: Zone;
  index: number;
  row: Row;
}

export interface BlockPlace extends RowPlace {
  column: number;
  element: ScreenElement;
}

export const findRow = (layout: Layout, rowId: string): RowPlace | null => {
  for (const zone of ZONES) {
    const index = layout.zones[zone].findIndex((row) => row.id === rowId);
    if (index >= 0) return { zone, index, row: layout.zones[zone][index] };
  }
  return null;
};

export const findBlock = (layout: Layout, blockId: string): BlockPlace | null => {
  for (const zone of ZONES) {
    for (const [index, row] of layout.zones[zone].entries()) {
      const column = row.columns.findIndex((cell) => cell?.id === blockId);
      if (column >= 0) return { zone, index, row, column, element: row.columns[column]! };
    }
  }
  return null;
};

export const elementsOf = (layout: Layout): ScreenElement[] =>
  ZONES.flatMap((zone) => layout.zones[zone].flatMap((row) => row.columns.filter((c): c is ScreenElement => !!c)));

const edit = (layout: Layout, change: (copy: Layout) => void): Layout => {
  const copy = structuredClone(layout);
  change(copy);
  return copy;
};

const blockCount = (row: Row): number => row.columns.filter((cell) => cell).length;

/** Take a block out as from a list: its column goes, its row too if left empty. */
const takeOut = (layout: Layout, blockId: string): { element: ScreenElement; place: BlockPlace; rowRemoved: boolean } => {
  const place = findBlock(layout, blockId);
  if (!place) throw new Error(`Unknown block ${blockId}`);
  place.row.columns.splice(place.column, 1);
  const rowRemoved = !place.row.columns.length;
  if (rowRemoved) layout.zones[place.zone].splice(place.index, 1);
  return { element: place.element, place, rowRemoved };
};

/** A block (new or moved) in a new row of `zone`, at row position `index`. */
export const placeInNewRow = (layout: Layout, zone: Zone, index: number, block: ScreenElement | string): Layout =>
  edit(layout, (copy) => {
    let element: ScreenElement;
    let at = index;
    if (typeof block === "string") {
      const taken = takeOut(copy, block);
      element = taken.element;
      if (taken.rowRemoved && taken.place.zone === zone && taken.place.index < at) at -= 1;
    } else element = block;
    copy.zones[zone].splice(at, 0, newRow([{ ...element, span: 1 }]));
  });

/** A block (new or moved) in a new column of a row, at column position `index`. */
export const placeInNewColumn = (layout: Layout, rowId: string, index: number, block: ScreenElement | string): Layout =>
  edit(layout, (copy) => {
    const target = findRow(copy, rowId);
    if (!target) throw new Error(`Unknown row ${rowId}`);
    const sameRow = typeof block === "string" && target.row.columns.some((cell) => cell?.id === block);
    if (!sameRow && target.row.columns.length >= MAX_COLUMNS) throw new Error("The row is full");
    let element: ScreenElement;
    let at = index;
    if (typeof block === "string") {
      const place = findBlock(copy, block)!;
      element = place.element;
      if (sameRow) {
        place.row.columns.splice(place.column, 1);
        if (place.column < at) at -= 1;
      } else takeOut(copy, block);
    } else element = block;
    target.row.columns.splice(at, 0, element);
  });

/** A block (new or moved) in an empty column. */
export const fillColumn = (layout: Layout, rowId: string, column: number, block: ScreenElement | string): Layout =>
  edit(layout, (copy) => {
    const target = findRow(copy, rowId);
    if (!target || target.row.columns[column] !== null) throw new Error("Not an empty column");
    let element: ScreenElement;
    let at = column;
    if (typeof block === "string") {
      const taken = takeOut(copy, block);
      element = taken.element;
      if (taken.place.row === target.row && taken.place.column < at) at -= 1;
    } else element = block;
    target.row.columns[at] = { ...element, span: 1 };
  });

export const moveRow = (layout: Layout, rowId: string, zone: Zone, index: number): Layout =>
  edit(layout, (copy) => {
    const place = findRow(copy, rowId)!;
    copy.zones[place.zone].splice(place.index, 1);
    const at = place.zone === zone && place.index < index ? index - 1 : index;
    copy.zones[zone].splice(at, 0, place.row);
  });

/** Move a row up (-1) or down (+1) inside its zone. */
export const shiftRow = (layout: Layout, rowId: string, delta: number): Layout => {
  const place = findRow(layout, rowId)!;
  const target = place.index + delta;
  if (target < 0 || target >= layout.zones[place.zone].length) return layout;
  return moveRow(layout, rowId, place.zone, delta > 0 ? target + 1 : target);
};

export const addRow = (layout: Layout, zone: Zone, columns: number): { layout: Layout; row: Row } => {
  const row = newRow(Array.from({ length: columns }, () => null));
  return { layout: edit(layout, (copy) => copy.zones[zone].push(row)), row };
};

export const removeRow = (layout: Layout, rowId: string): Layout =>
  edit(layout, (copy) => {
    const place = findRow(copy, rowId)!;
    copy.zones[place.zone].splice(place.index, 1);
  });

/** Copy of a row (new ids) right after it. */
export const duplicateRow = (layout: Layout, rowId: string): { layout: Layout; row: Row } => {
  const place = findRow(layout, rowId)!;
  const row = withNewIds(place.row);
  return { layout: edit(layout, (copy) => copy.zones[place.zone].splice(place.index + 1, 0, row)), row };
};

export const updateRow = (layout: Layout, rowId: string, changes: Partial<Pick<Row, "valign">>): Layout =>
  edit(layout, (copy) => Object.assign(findRow(copy, rowId)!.row, changes));

/** Change the number of columns; empty columns are added or removed from the right. */
export const setColumns = (layout: Layout, rowId: string, count: number): Layout => {
  const place = findRow(layout, rowId)!;
  if (count < Math.max(1, blockCount(place.row)) || count > MAX_COLUMNS) {
    throw new Error("Fewer columns than blocks: move or delete blocks first");
  }
  return edit(layout, (copy) => {
    const columns = findRow(copy, rowId)!.row.columns;
    while (columns.length < count) columns.push(null);
    for (let i = columns.length - 1; columns.length > count && i >= 0; i--) {
      if (columns[i] === null) columns.splice(i, 1);
    }
  });
};

/** Delete a block: its column stays, empty. */
export const clearBlock = (layout: Layout, blockId: string): Layout =>
  edit(layout, (copy) => {
    const place = findBlock(copy, blockId)!;
    place.row.columns[place.column] = null;
  });

export const updateBlock = (layout: Layout, blockId: string, element: ScreenElement): Layout =>
  edit(layout, (copy) => {
    const place = findBlock(copy, blockId)!;
    place.row.columns[place.column] = element;
  });

/** Swap a block with its left (-1) or right (+1) neighbour column. */
export const shiftBlock = (layout: Layout, blockId: string, delta: number): Layout => {
  const place = findBlock(layout, blockId)!;
  const target = place.column + delta;
  if (target < 0 || target >= place.row.columns.length) return layout;
  return edit(layout, (copy) => {
    const columns = findRow(copy, place.row.id)!.row.columns;
    [columns[place.column], columns[target]] = [columns[target], columns[place.column]];
  });
};

/** Same content with new ids (rows and blocks). */
export const withNewIds = <T>(value: T): T =>
  JSON.parse(JSON.stringify(value), (key, v) => (key === "id" ? newId(String(v).charAt(0) || "b") : v));

/** Custom landscape layout: a copy of the portrait one, with its own ids. */
export const customLandscape = <T extends ScreenLayouts>(screen: T): T => ({
  ...screen,
  landscape: withNewIds(screen.portrait),
});
