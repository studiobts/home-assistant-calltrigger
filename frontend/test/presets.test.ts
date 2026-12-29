import assert from "node:assert/strict";
import { test } from "node:test";
import { applyType, blankDefinition } from "../src/presets.ts";

test("a new warning without a camera plays on the earpiece, the other types on the loudspeaker", () => {
  const output = (type: Parameters<typeof applyType>[1]) => applyType(blankDefinition("c"), type, undefined).options.audio_output;
  for (const type of ["sos", "fire", "gas", "flood", "fault"] as const) assert.equal(output(type), "earpiece", type);
  for (const type of ["doorbell", "gate", "delivery", "person", "intrusion", "custom"] as const) assert.equal(output(type), "speaker", type);
});

test("picking a type keeps the other options", () => {
  const d = { ...blankDefinition("c"), options: { automation_only: true } };
  assert.deepEqual(applyType(d, "gas", undefined).options, { automation_only: true, audio_output: "earpiece" });
});
