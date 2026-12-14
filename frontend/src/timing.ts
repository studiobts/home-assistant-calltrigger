// Steps of a call latency trace (Settings > Diagnostics > Trace call latency),
// shown in the History.

import type { TimingSummary } from "./types";

export interface TimingStep {
  key: string;
  label: string;
  ms: number;
  color: string;
}

const STEPS: readonly (readonly [keyof TimingSummary, string, string])[] = [
  ["ha_ms", "Home Assistant", "#5c6bc0"],
  ["relay_ms", "Relay", "#26a69a"],
  ["delivery_ms", "FCM delivery", "#ffa726"],
  ["phone_ms", "Phone", "#ab47bc"],
  ["open_ms", "Call screen", "#78909c"],
  ["load_ms", "Call loaded", "#8d6e63"],
];

/** Known steps of a summary, in order (negative values from clock errors count as 0). */
export const timingSteps = (summary: TimingSummary): TimingStep[] =>
  STEPS.flatMap(([key, label, color]) => {
    const ms = summary[key];
    return typeof ms === "number" ? [{ key, label, ms: Math.max(ms, 0), color }] : [];
  });

export const formatMs = (ms: number | null): string =>
  ms === null ? "—" : ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(ms < 10000 ? 2 : 1)} s`;

/** Notes that explain a delay: what the relay and the phone reported. */
export const timingNotes = (summary: TimingSummary, phoneState: Record<string, unknown> | undefined): string[] => {
  const notes: string[] = [];
  if (summary.push_result && summary.push_result !== "ok") notes.push(`push ${summary.push_result}`);
  if (summary.relay_cold_start) notes.push("relay cold start");
  if (summary.relay_ms !== null) {
    notes.push(
      `relay: lookup ${formatMs(summary.relay_lookup_ms)}, FCM ${formatMs(summary.relay_fcm_ms)}, network ${formatMs(summary.relay_network_ms)}`,
    );
  }
  if (summary.fcm_downgraded) notes.push("FCM lowered the priority");
  if (phoneState) {
    if (phoneState.idle) notes.push("phone in Doze");
    if (phoneState.power_save) notes.push("power saving on");
    if (phoneState.battery_optimized) notes.push("battery optimization on");
    if (phoneState.interactive === false) notes.push("screen off");
    if (phoneState.full_screen_intent === false) notes.push("full-screen permission missing");
    if (phoneState.waiting) notes.push("another call was on screen");
    if (phoneState.standby_bucket) notes.push(`standby bucket ${phoneState.standby_bucket}`);
    if (phoneState.network) notes.push(`network ${phoneState.network}`);
  } else if (summary.push_result === "ok") {
    notes.push("no report from the phone yet");
  }
  if (summary.sync_error_ms !== null) notes.push(`phone times ±${formatMs(summary.sync_error_ms)}`);
  return notes;
};
