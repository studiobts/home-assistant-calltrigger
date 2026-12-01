// Call types and the starting configuration each one creates.
// Presets only fill in a new definition: everything stays editable.

import type { Action, CallDefinition, CallType, Priority, Screen } from "./types";

export interface CallTypeInfo {
  label: string;
  icon: string;
  priority: Priority;
}

export const CALL_TYPES: Record<CallType, CallTypeInfo> = {
  doorbell: { label: "Doorbell", icon: "mdi:doorbell-video", priority: "high" },
  intrusion: { label: "Intrusion alarm", icon: "mdi:shield-alert", priority: "critical" },
  person: { label: "Person / vehicle detected", icon: "mdi:account-eye", priority: "normal" },
  fire: { label: "Fire / smoke", icon: "mdi:fire-alert", priority: "critical" },
  gas: { label: "Gas / CO", icon: "mdi:molecule-co", priority: "critical" },
  flood: { label: "Water leak", icon: "mdi:water-alert", priority: "high" },
  sos: { label: "SOS / assistance", icon: "mdi:account-alert", priority: "critical" },
  gate: { label: "Gate / access", icon: "mdi:gate", priority: "normal" },
  fault: { label: "Critical fault", icon: "mdi:alert-octagon", priority: "high" },
  delivery: { label: "Delivery", icon: "mdi:package-variant", priority: "normal" },
  custom: { label: "Custom", icon: "mdi:phone-ring", priority: "normal" },
};

export const PRIORITIES: readonly (readonly [Priority, string])[] = [
  ["critical", "Critical"],
  ["high", "High"],
  ["normal", "Normal"],
];

const HANGUP: Action = {
  id: "hangup",
  kind: "hangup",
  label: "Hang up",
  style: "danger",
  visible_in: ["active"],
};

const ACKNOWLEDGE: Action = {
  id: "acknowledge",
  kind: "acknowledge",
  label: "I'm on it",
  style: "primary",
  visible_in: ["ringing", "active"],
};

// The sequence is left empty: the wizard asks for it.
const OPEN_DOOR: Action = {
  id: "open",
  kind: "script",
  label: "Open",
  style: "primary",
  sequence: [],
  visible_in: ["ringing", "active"],
  require_biometric: true,
  close_call_after: true,
};

/** Screens: title on top, a visual in the middle, buttons at the bottom. */
const screens = (visual: "camera" | "text", actions: Action[]): Record<"ringing" | "active", Screen> => {
  const title = { columns: [{ element: { type: "text" as const, source: "title", style: "title" as const } }] };
  const buttons = (screen: "ringing" | "active") => ({
    columns: actions
      .filter((a) => a.visible_in?.includes(screen))
      .map((a) => ({ element: { type: "button" as const, action_id: a.id } })),
  });
  const ringingVisual =
    visual === "camera"
      ? { height: 3, columns: [{ element: { type: "snapshot" as const, source: "snapshot" } }] }
      : { height: 2, columns: [{ element: { type: "text" as const, source: "message", style: "body" as const } }] };
  const activeVisual =
    visual === "camera"
      ? { height: 3, columns: [{ element: { type: "stream" as const, camera_entity: "" } }] }
      : { height: 2, columns: [{ element: { type: "tts" as const, source: "message" } }] };
  return {
    ringing: { rows: [title, ringingVisual, buttons("ringing")].filter((r) => r.columns.length) },
    active: { rows: [title, activeVisual, buttons("active")].filter((r) => r.columns.length) },
  };
};

const CAMERA_TYPES: CallType[] = ["doorbell", "person", "gate", "delivery", "intrusion", "sos"];
const DOOR_TYPES: CallType[] = ["doorbell", "gate"];

/** Build a new definition of `type` with the given id. */
export const newDefinition = (type: CallType, id: string): CallDefinition => {
  const info = CALL_TYPES[type];
  const camera = CAMERA_TYPES.includes(type);
  const actions = [
    ...(DOOR_TYPES.includes(type) ? [OPEN_DOOR] : []),
    ...(info.priority === "critical" ? [ACKNOWLEDGE] : []),
    HANGUP,
  ];
  return {
    id,
    name: info.label,
    enabled: true,
    type,
    priority: info.priority,
    triggers: [],
    conditions: [],
    targets: { device_ids: [], user_ids: [] },
    ring: { timeout: 30, cooldown: 10, broadcast: false, escalation: null },
    data_sources: [
      { id: "title", kind: "template", template: info.label },
      camera
        ? { id: "snapshot", kind: "snapshot", entity_id: "" }
        : { id: "message", kind: "template", template: "" },
    ],
    screens: screens(camera ? "camera" : "text", actions),
    actions,
    options: { preview_on_lock_screen: true, automation_only: false },
  };
};
