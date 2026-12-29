// Free/Pro limits, as applied by the app (see the app's docs/free-plan.md).
// The panel only explains them: every feature can be configured.

import type { Device } from "./types";

/** Calls a Free phone receives with their design, per home; the others ring with the basic screen. */
export const FREE_CALLS = 5;

export const STREAM_PRO_NOTE = "Live stream is a Pro feature: Free phones show a still picture of the camera.";
export const TTS_PRO_NOTE = "Text to speech is a Pro feature: Free phones do not read it.";
export const AUDIO_PRO_NOTE = "Pro only: Free phones play nothing after the answer.";
export const BROADCAST_PRO_NOTE = "Pro feature: Free phones stop ringing when someone answers.";
export const FEEDBACK_PRO_NOTE = "Pro feature: Free phones stop ringing at the first confirmation.";
export const ESCALATION_PRO_NOTE = "Pro feature: Free phones do not receive the escalation.";

export const PLAN_LABELS: Record<Device["plan"], string> = { free: "Free", trial: "Pro trial", pro: "Pro" };
