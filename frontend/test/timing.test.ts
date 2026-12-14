import assert from "node:assert/strict";
import { test } from "node:test";
import { formatMs, timingNotes, timingSteps } from "../src/timing.ts";
import type { TimingSummary } from "../src/types.ts";

const summary: TimingSummary = {
  total_ms: 1240,
  ha_ms: 10,
  relay_ms: 230,
  relay_network_ms: 130,
  relay_lookup_ms: 40,
  relay_fcm_ms: 60,
  relay_cold_start: true,
  delivery_ms: 960,
  phone_ms: 40,
  open_ms: null,
  load_ms: null,
  sync_error_ms: 20,
  fcm_downgraded: false,
  push_result: "ok",
};

test("steps keep the known durations in order", () => {
  assert.deepEqual(
    timingSteps({ ...summary, ha_ms: -2 }).map((s) => [s.key, s.ms]),
    [
      ["ha_ms", 0],
      ["relay_ms", 230],
      ["delivery_ms", 960],
      ["phone_ms", 40],
    ],
  );
});

test("durations are formatted in ms or s", () => {
  assert.equal(formatMs(null), "—");
  assert.equal(formatMs(950), "950 ms");
  assert.equal(formatMs(1240), "1.24 s");
  assert.equal(formatMs(65000), "65.0 s");
});

test("notes explain the delay", () => {
  const notes = timingNotes(summary, { idle: true, interactive: false, battery_optimized: true, network: "cellular" });
  assert.ok(notes.includes("relay cold start"));
  assert.ok(notes.includes("phone in Doze"));
  assert.ok(notes.includes("screen off"));
  assert.ok(notes.includes("network cellular"));
  assert.ok(notes.includes("battery optimization on"));
  assert.ok(timingNotes(summary, undefined).includes("no report from the phone yet"));
});
