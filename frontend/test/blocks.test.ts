import assert from "node:assert/strict";
import { test } from "node:test";
import { BLOCKS, canAdd, newBackground, newBlock, prune } from "../src/designer/blocks.ts";
import { clearBlock, emptyLayout, placeInNewRow, singlePage } from "../src/designer/model.ts";
import type { CallDefinition } from "../src/types.ts";

const definition = (): CallDefinition => ({
  id: "c",
  name: "C",
  enabled: true,
  priority: "normal",
  triggers: [],
  conditions: [],
  targets: { all: true, device_ids: [], user_ids: [] },
  ring: {},
  data_sources: [],
  actions: [],
  options: {},
  screens: {
    ringing: singlePage(emptyLayout()),
    active: singlePage(emptyLayout()),
  },
});

test("a button on both screens: one action shown on both", () => {
  const d = definition();
  const button = newBlock("button");
  d.actions = button.actions;
  d.screens.ringing.pages[0].portrait = placeInNewRow(d.screens.ringing.pages[0].portrait, "bottom", 0, button.element);
  d.screens.active.pages[0].portrait = placeInNewRow(d.screens.active.pages[0].portrait, "bottom", 0, { ...button.element, id: "copy" });
  assert.deepEqual(prune(d).actions[0].visible_in, ["ringing", "active"]);
});

test("deleting the button drops its action", () => {
  const d = definition();
  const button = newBlock("button");
  d.actions = button.actions;
  d.screens.active.pages[0].portrait = placeInNewRow(d.screens.active.pages[0].portrait, "bottom", 0, button.element);
  assert.equal(prune(d).actions.length, 1);
  d.screens.active.pages[0].portrait = clearBlock(d.screens.active.pages[0].portrait, button.element.id);
  assert.equal(prune(d).actions.length, 0);
});

test("snapshot blocks and backgrounds own their data source", () => {
  const d = definition();
  const snapshot = newBlock("snapshot");
  const background = newBackground("snapshot");
  d.data_sources = [...snapshot.sources, ...background.sources, { id: "orphan", kind: "template", template: "x" }];
  d.screens.ringing.pages[0].portrait = { ...placeInNewRow(d.screens.ringing.pages[0].portrait, "middle", 0, snapshot.element), background: background.background };
  assert.deepEqual(
    prune(d).data_sources.map((s) => s.id).sort(),
    [snapshot.sources[0].id, background.sources[0].id].sort(),
  );
});

test("a custom landscape keeps what it uses", () => {
  const d = definition();
  const button = newBlock("button");
  d.actions = button.actions;
  d.screens.active.pages[0].landscape = placeInNewRow(emptyLayout(), "top", 0, button.element);
  assert.deepEqual(prune(d).actions[0].visible_in, ["active"]);
});

test("a button on another page keeps its action", () => {
  const d = definition();
  const button = newBlock("button");
  d.actions = button.actions;
  d.screens.ringing.pages.push({ id: "right", portrait: placeInNewRow(emptyLayout(), "top", 0, button.element), landscape: null });
  assert.deepEqual(prune(d).actions[0].visible_in, ["ringing"]);
});

test("a speech can be added to the active call screen only, every other block to both", () => {
  assert.equal(canAdd("tts", "ringing"), false);
  assert.equal(canAdd("tts", "active"), true);
  for (const { type } of BLOCKS.filter((b) => b.type !== "tts")) {
    assert.ok(canAdd(type, "ringing") && canAdd(type, "active"), type);
  }
});
