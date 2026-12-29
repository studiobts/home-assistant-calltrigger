import assert from "node:assert/strict";
import { test } from "node:test";
import { afterRecipientsEdit, recipientsWarning, withoutLostDevices } from "../src/editor/recipients.ts";
import type { CallDefinition, Device, Targets } from "../src/types";

const device = (id: string, has_access = true) => ({ id, user_id: `user-${id}`, has_access }) as Device;
const list = (...device_ids: string[]): Targets => ({ all: false, device_ids, user_ids: [] });
const call = (targets: Targets, escalation?: Targets) =>
  ({ targets, ring: { escalation: escalation ? { targets: escalation } : null } }) as unknown as CallDefinition;

test("reachable recipients give no warning", () => {
  assert.equal(recipientsWarning(call(list("a")), [device("a")]), null);
  assert.equal(recipientsWarning(call({ all: true, device_ids: [], user_ids: [] }), [device("a")]), null);
  assert.equal(recipientsWarning(call({ all: false, device_ids: [], user_ids: ["user-a"] }), [device("a")]), null);
});

test("a new call without recipients gives no warning", () => {
  assert.equal(recipientsWarning(call({ device_ids: [], user_ids: [] }), []), null);
});

test("a call nobody receives is reported", () => {
  assert.match(recipientsWarning(call(list("gone")), [device("a")])!, /No phone receives this call/);
  assert.match(recipientsWarning(call(list("a")), [device("a", false)])!, /No phone receives this call/);
});

test("lost phones are reported and removed, in the escalation too", () => {
  const definition = call(list("a", "gone"), list("b", "lost"));
  const devices = [device("a"), device("b"), device("lost", false)];
  assert.match(recipientsWarning(definition, devices)!, /chosen as recipient/);
  const cleaned = withoutLostDevices(definition, devices);
  assert.deepEqual(cleaned.targets.device_ids, ["a"]);
  assert.deepEqual(cleaned.ring.escalation!.targets.device_ids, ["b"]);
  assert.equal(recipientsWarning(cleaned, devices), null);
  assert.equal(withoutLostDevices(cleaned, devices), cleaned);
});

test("an escalation nobody receives is reported", () => {
  assert.match(recipientsWarning(call(list("a"), list("gone")), [device("a")])!, /No phone receives the escalation/);
});

test("choosing the phone paired again drops the old one", () => {
  const devices = [device("new")];
  const edited = afterRecipientsEdit(call(list("old")), call(list("old", "new")), devices);
  assert.deepEqual(edited.targets.device_ids, ["new"]);
  assert.equal(recipientsWarning(edited, devices), null);
});

test("choosing an escalation phone drops the lost ones", () => {
  const devices = [device("a"), device("new")];
  const edited = afterRecipientsEdit(call(list("a"), list("old")), call(list("a"), list("old", "new")), devices);
  assert.deepEqual(edited.ring.escalation!.targets.device_ids, ["new"]);
});

test("changing another field keeps the recipients as they are", () => {
  const before = call(list("old"));
  const after = { ...before, ring: { ...before.ring, timeout: 45 }, targets: list("old") };
  assert.equal(afterRecipientsEdit(before, after, [device("new")]), after);
});
