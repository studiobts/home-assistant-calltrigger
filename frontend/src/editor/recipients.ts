// Recipients that can no longer ring: phones deleted, revoked or without
// access, users without a phone. The definition keeps their ids, so a phone
// paired again (a new device) must be chosen again.

import type { CallDefinition, Device, Targets } from "../types";

/** Chosen devices that cannot ring anymore. */
const lostDevices = (targets: Targets, devices: Device[]): string[] =>
  targets.all ? [] : targets.device_ids.filter((id) => !devices.some((d) => d.id === id && d.has_access));

const reachesSomeone = (targets: Targets, devices: Device[]): boolean =>
  devices.some(
    (d) => d.has_access && (targets.all || targets.device_ids.includes(d.id) || targets.user_ids.includes(d.user_id)),
  );

/** What is wrong with the recipients, or null. */
export const recipientsWarning = (d: CallDefinition, devices: Device[]): string | null => {
  const { targets } = d;
  const escalation = d.ring.escalation?.targets;
  // New call: nothing chosen yet.
  if (targets.all === undefined || (!targets.all && !targets.device_ids.length && !targets.user_ids.length)) return null;
  if (!reachesSomeone(targets, devices)) return "No phone receives this call: its recipients have no paired phone.";
  if (lostDevices(targets, devices).length) return "A phone chosen as recipient is no longer paired: it does not ring.";
  if (escalation && !reachesSomeone(escalation, devices) && (escalation.device_ids.length || escalation.user_ids.length)) {
    return "No phone receives the escalation: its recipients have no paired phone.";
  }
  if (escalation && lostDevices(escalation, devices).length) {
    return "A phone chosen for the escalation is no longer paired: it does not ring.";
  }
  return null;
};

/** The definition without the lost devices; the same object when there is none. */
export const withoutLostDevices = (d: CallDefinition, devices: Device[]): CallDefinition => {
  const escalation = d.ring.escalation;
  const lost = new Set([
    ...lostDevices(d.targets, devices),
    ...(escalation ? lostDevices(escalation.targets, devices) : []),
  ]);
  if (!lost.size) return d;
  const clean = (targets: Targets): Targets => ({
    ...targets,
    device_ids: targets.device_ids.filter((id) => !lost.has(id)),
  });
  return {
    ...d,
    targets: clean(d.targets),
    ring: { ...d.ring, escalation: escalation && { ...escalation, targets: clean(escalation.targets) } },
  };
};
