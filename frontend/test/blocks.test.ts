import assert from "node:assert/strict";
import { test } from "node:test";
import { newBackground, newBlock, prune } from "../src/designer/blocks.ts";
import { clearBlock, emptyLayout, placeInNewRow } from "../src/designer/model.ts";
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
    ringing: { portrait: emptyLayout(), landscape: null },
    active: { portrait: emptyLayout(), landscape: null },
  },
});

test("a button on both screens: one action shown on both", () => {
  const d = definition();
  const button = newBlock("button");
  d.actions = button.actions;
  d.screens.ringing.portrait = placeInNewRow(d.screens.ringing.portrait, "bottom", 0, button.element);
  d.screens.active.portrait = placeInNewRow(d.screens.active.portrait, "bottom", 0, { ...button.element, id: "copy" });
  assert.deepEqual(prune(d).actions[0].visible_in, ["ringing", "active"]);
});

test("deleting the button drops its action", () => {
  const d = definition();
  const button = newBlock("button");
  d.actions = button.actions;
  d.screens.active.portrait = placeInNewRow(d.screens.active.portrait, "bottom", 0, button.element);
  assert.equal(prune(d).actions.length, 1);
  d.screens.active.portrait = clearBlock(d.screens.active.portrait, button.element.id);
  assert.equal(prune(d).actions.length, 0);
});

test("snapshot blocks and backgrounds own their data source", () => {
  const d = definition();
  const snapshot = newBlock("snapshot");
  const background = newBackground("snapshot");
  d.data_sources = [...snapshot.sources, ...background.sources, { id: "orphan", kind: "template", template: "x" }];
  d.screens.ringing.portrait = { ...placeInNewRow(d.screens.ringing.portrait, "middle", 0, snapshot.element), background: background.background };
  assert.deepEqual(
    prune(d).data_sources.map((s) => s.id).sort(),
    [snapshot.sources[0].id, background.sources[0].id].sort(),
  );
});

test("a custom landscape keeps what it uses", () => {
  const d = definition();
  const button = newBlock("button");
  d.actions = button.actions;
  d.screens.active.landscape = placeInNewRow(emptyLayout(), "top", 0, button.element);
  assert.deepEqual(prune(d).actions[0].visible_in, ["active"]);
});
