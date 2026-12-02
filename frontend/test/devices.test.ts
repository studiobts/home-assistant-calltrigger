import assert from "node:assert/strict";
import { test } from "node:test";
import catalog from "../src/designer/devices/catalog.json" with { type: "json" };
import { matchModel, searchModels, selectorEntries, type Catalog } from "../src/designer/devices/devices.ts";
import type { Device, Hardware } from "../src/types.ts";

const CATALOG = catalog as Catalog;
const hardware = (model: string): Hardware => ({
  manufacturer: "samsung",
  model,
  screen: { width_dp: 400, height_dp: 880, density: 2.5, insets: { top: 30, bottom: 40, left: 0, right: 0 } },
});
const device = (id: string, model: string): Device => ({
  id,
  user_id: "u",
  name: id,
  platform: "android",
  app_version: "1",
  plan: "free",
  capabilities: {},
  hardware: hardware(model),
  push_ready: true,
  revoked: false,
  registered_at: "",
  last_seen: "",
});

test("reported models match the catalog by prefix, case ignored", () => {
  assert.equal(matchModel(CATALOG, hardware("SM-A566B"))?.id, "galaxy_a56");
  assert.equal(matchModel(CATALOG, hardware("sm-a566e"))?.id, "galaxy_a56");
  assert.equal(matchModel(CATALOG, hardware("SM-X000"))?.id, undefined);
});

test("paired phones first, unknown ones from their metrics, favourites not repeated", () => {
  const entries = selectorEntries(CATALOG, [device("Paolo", "SM-A566B"), device("Tab", "SM-X000")], ["galaxy_a56", "iphone_se"]);
  assert.deepEqual(
    entries.map((e) => e.label),
    ["Paolo · Galaxy A56", "Tab · SM-X000", "iPhone SE"],
  );
  assert.equal(entries[1].model.screen.width_dp, 400);
  assert.equal(entries[1].model.frame.image, null);
});

test("search filters combine", () => {
  assert.deepEqual(
    searchModels(CATALOG, { manufacturer: "Apple", maxInches: 5 }).map((m) => m.id),
    ["iphone_se"],
  );
  assert.deepEqual(searchModels(CATALOG, { text: "galaxy", platform: "android" }).length, 2);
});
