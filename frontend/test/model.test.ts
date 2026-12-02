import assert from "node:assert/strict";
import { test } from "node:test";
import {
  addRow,
  clearBlock,
  customLandscape,
  emptyLayout,
  fillColumn,
  findBlock,
  moveRow,
  placeInNewColumn,
  placeInNewRow,
  setColumns,
  shiftBlock,
} from "../src/designer/model.ts";
import type { Layout, ScreenElement } from "../src/types.ts";

const block = (id: string): ScreenElement => ({ id, type: "spacer" });
const ids = (layout: Layout) =>
  Object.fromEntries(
    Object.entries(layout.zones).map(([zone, rows]) => [zone, rows.map((row) => row.columns.map((c) => c?.id ?? "-").join(""))]),
  );

const sample = (): Layout => {
  let layout = emptyLayout();
  layout = placeInNewRow(layout, "top", 0, block("a"));
  layout = placeInNewColumn(layout, layout.zones.top[0].id, 1, block("b"));
  layout = placeInNewRow(layout, "bottom", 0, block("c"));
  return layout;
};

test("new rows and columns", () => {
  assert.deepEqual(ids(sample()), { top: ["ab"], middle: [], bottom: ["c"] });
});

test("operations leave the argument untouched", () => {
  const layout = sample();
  const before = JSON.stringify(layout);
  clearBlock(layout, "a");
  placeInNewRow(layout, "middle", 0, "a");
  assert.equal(JSON.stringify(layout), before);
});

test("moving a block in its own row adjusts the index", () => {
  const layout = sample();
  const moved = placeInNewColumn(layout, layout.zones.top[0].id, 2, "a");
  assert.deepEqual(ids(moved).top, ["ba"]);
});

test("moving the only block of a row into a new row of the same zone keeps the order", () => {
  let layout = sample();
  layout = placeInNewRow(layout, "bottom", 1, block("d"));
  // c is alone in bottom row 0: moved after d, its old row goes.
  const moved = placeInNewRow(layout, "bottom", 2, "c");
  assert.deepEqual(ids(moved).bottom, ["d", "c"]);
});

test("a moved block leaves no column behind; an empty column is filled", () => {
  let layout = sample();
  const { layout: withRow, row } = addRow(layout, "middle", 2);
  layout = fillColumn(withRow, row.id, 1, "b");
  assert.deepEqual(ids(layout), { top: ["a"], middle: ["-b"], bottom: ["c"] });
  // In its own row: the column it leaves goes.
  const base = sample();
  const own = setColumns(base, base.zones.top[0].id, 3);
  assert.deepEqual(ids(fillColumn(own, own.zones.top[0].id, 2, "a")).top, ["ba"]);
});

test("fewer columns than blocks is refused; empty columns go from the right", () => {
  const layout = sample();
  const rowId = layout.zones.top[0].id;
  assert.throws(() => setColumns(layout, rowId, 1));
  const wider = setColumns(layout, rowId, 4);
  assert.deepEqual(ids(wider).top, ["ab--"]);
  assert.deepEqual(ids(setColumns(wider, rowId, 3)).top, ["ab-"]);
});

test("a full row takes no new column", () => {
  let layout = sample();
  const rowId = layout.zones.top[0].id;
  layout = setColumns(layout, rowId, 4);
  layout = fillColumn(layout, rowId, 2, block("x"));
  layout = fillColumn(layout, rowId, 3, block("y"));
  assert.throws(() => placeInNewColumn(layout, rowId, 0, "c"));
  // Its own blocks still move inside it.
  assert.deepEqual(ids(placeInNewColumn(layout, rowId, 0, "y")).top, ["yabx"]);
});

test("delete keeps the column; shift swaps neighbours", () => {
  const layout = sample();
  assert.deepEqual(ids(clearBlock(layout, "a")).top, ["-b"]);
  assert.deepEqual(ids(shiftBlock(layout, "a", 1)).top, ["ba"]);
  assert.equal(shiftBlock(layout, "a", -1), layout);
});

test("rows move between zones", () => {
  const layout = sample();
  const moved = moveRow(layout, layout.zones.bottom[0].id, "top", 0);
  assert.deepEqual(ids(moved), { top: ["c", "ab"], middle: [], bottom: [] });
});

test("custom landscape is an independent copy with new ids", () => {
  const portrait = sample();
  const screen = customLandscape({ portrait, landscape: null });
  assert.ok(screen.landscape);
  assert.equal(findBlock(screen.landscape, "a"), null);
  assert.equal(screen.landscape.zones.top[0].columns.length, 2);
  assert.notEqual(screen.landscape.zones.top[0].id, portrait.zones.top[0].id);
});
