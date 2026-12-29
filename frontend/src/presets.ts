// Call types: each one only picks a ready starting design for a new call
// (screens, buttons, priority). The type itself is not saved.

import { newBackground, newBlock } from "./designer/blocks.ts";
import { emptyLayout, newRow, singlePage } from "./designer/model.ts";
import type { Action, AudioOutput, Background, CallDefinition, DataSource, Layout, Priority, ScreenElement, Zone } from "./types";

export type CallType =
  | "doorbell"
  | "gate"
  | "delivery"
  | "person"
  | "intrusion"
  | "sos"
  | "fire"
  | "gas"
  | "flood"
  | "fault"
  | "custom";

export interface CallTypeInfo {
  label: string;
  icon: string;
  priority: Priority;
  description: string;
  /** Default: speaker. A warning without a camera is heard with the phone at the ear. */
  audio?: AudioOutput;
  /** Nothing more to see or hear after the answer: the phone only confirms or declines. */
  single?: boolean;
}

export const CALL_TYPES: Record<CallType, CallTypeInfo> = {
  doorbell: { label: "Doorbell", icon: "mdi:doorbell-video", priority: "high", description: "Live camera, open the door." },
  gate: { label: "Gate / access", icon: "mdi:gate", priority: "normal", description: "Live camera, open the gate." },
  delivery: { label: "Delivery", icon: "mdi:package-variant", priority: "normal", description: "Camera picture and a message.", single: true },
  person: { label: "Person / vehicle detected", icon: "mdi:account-eye", priority: "normal", description: "Live camera of the detection." },
  intrusion: { label: "Intrusion alarm", icon: "mdi:shield-alert", priority: "critical", description: "Live camera, take over, disarm with a code." },
  sos: { label: "SOS / assistance", icon: "mdi:account-alert", priority: "critical", description: "Large warning, take over.", audio: "earpiece" },
  fire: { label: "Fire / smoke", icon: "mdi:fire-alert", priority: "critical", description: "Large warning, to confirm.", audio: "earpiece", single: true },
  gas: { label: "Gas / CO", icon: "mdi:molecule-co", priority: "critical", description: "Large warning, to confirm.", audio: "earpiece", single: true },
  flood: { label: "Water leak", icon: "mdi:water-alert", priority: "high", description: "Large warning, to confirm.", audio: "earpiece", single: true },
  fault: { label: "Critical fault", icon: "mdi:alert-octagon", priority: "high", description: "Warning with the state of an entity.", audio: "earpiece", single: true },
  custom: { label: "Custom", icon: "mdi:phone-ring", priority: "normal", description: "A simple screen to build your own." },
};

export const PRIORITIES: readonly (readonly [Priority, string])[] = [
  ["critical", "Critical"],
  ["high", "High"],
  ["normal", "Normal"],
];

export const AUDIO_OUTPUTS: readonly (readonly [AudioOutput, string])[] = [
  ["speaker", "Loudspeaker"],
  ["earpiece", "Earpiece (phone at the ear)"],
];

/** Collects the elements, data sources and actions of a starting design. */
class Design {
  sources: DataSource[] = [];
  actions: Action[] = [];

  block(type: ScreenElement["type"], fields: Partial<ScreenElement> = {}): ScreenElement {
    const block = newBlock(type);
    this.sources.push(...block.sources);
    this.actions.push(...block.actions);
    return { ...block.element, ...fields };
  }

  button(label: string, icon: string, color: string, action: Partial<Action>): ScreenElement {
    const element = this.block("button", { icon, color });
    const index = this.actions.findIndex((a) => a.id === element.action_id);
    this.actions[index] = { ...this.actions[index], label, ...action };
    return element;
  }

  background(type: Background["type"]): Background {
    const created = newBackground(type);
    this.sources.push(...created.sources);
    return created.background;
  }

  layout(zones: Partial<Record<Zone, ScreenElement[][]>>, background: Background | null = null): Layout {
    const layout = emptyLayout();
    layout.background = background;
    for (const [zone, rows] of Object.entries(zones) as [Zone, ScreenElement[][]][]) {
      layout.zones[zone] = rows.map((cells) => newRow(cells));
    }
    return layout;
  }
}

const text = (d: Design, value: string, size: "s" | "m" | "l" | "xl", color = "#ffffff", weight: 400 | 500 | 700 = 500) =>
  d.block("text", { text: value, size, color, weight });

type Starter = Pick<CallDefinition, "screens" | "data_sources" | "actions">;

const camera = (message: string, opens: string | null): Starter => {
  const d = new Design();
  const open = () =>
    opens
      ? [[d.button(opens, "mdi:door-open", "#2e7d32", { kind: "perform", require_biometric: true, close_call_after: true })]]
      : [];
  return {
    screens: {
      ringing: singlePage(d.layout({ top: [[text(d, message, "m")]], bottom: open() }, d.background("stream"))),
      active: singlePage(d.layout({ middle: [[d.block("stream")]], bottom: open() })),
    },
    data_sources: d.sources,
    actions: d.actions,
  };
};

const alarm = (message: string, withCamera: boolean, code: boolean): Starter => {
  const d = new Design();
  const takeOver = () => [[d.button("I'm on it", "mdi:hand-back-right", "#1565c0", { kind: "acknowledge" })]];
  const disarm = code
    ? [[d.button("Disarm", "mdi:shield-off", "#2e7d32", { kind: "perform", requires_code: true, close_call_after: true })]]
    : [];
  return {
    screens: {
      ringing: singlePage(d.layout(
          { top: [[text(d, message, "xl", "#ff8a80", 700)]], bottom: takeOver() },
          withCamera ? d.background("stream") : null,
        )),
      active: singlePage(d.layout({
          top: [[text(d, message, "l", "#ff8a80", 700)]],
          middle: withCamera ? [[d.block("stream")]] : [[d.block("entity")]],
          bottom: [...takeOver(), ...disarm],
        })),
    },
    data_sources: d.sources,
    actions: d.actions,
  };
};

/** Single screen: Confirm takes the call over, so no button is needed. */
const warning = (message: string): Starter => {
  const d = new Design();
  const screen = singlePage(d.layout({ top: [[text(d, message, "xl", "#ff8a80", 700)]], middle: [[d.block("entity")]] }));
  return { screens: { ringing: screen, active: structuredClone(screen) }, data_sources: d.sources, actions: d.actions };
};

const custom = (): Starter => {
  const d = new Design();
  return {
    screens: {
      ringing: singlePage(d.layout({ top: [[text(d, "Text", "l")]] })),
      active: singlePage(d.layout({ top: [[text(d, "Text", "l")]] })),
    },
    data_sources: d.sources,
    actions: d.actions,
  };
};

const STARTERS: Record<CallType, () => Starter> = {
  doorbell: () => camera("Someone is at the door", "Open"),
  gate: () => camera("Someone is at the gate", "Open the gate"),
  delivery: () => {
    const d = new Design();
    const screen = singlePage(d.layout({ top: [[text(d, "A delivery has arrived", "m")]] }, d.background("snapshot")));
    return {
      screens: { ringing: screen, active: structuredClone(screen) },
      data_sources: d.sources,
      actions: d.actions,
    };
  },
  person: () => camera("Someone has been detected", null),
  intrusion: () => alarm("Intrusion detected", true, true),
  sos: () => alarm("Assistance requested", false, false),
  fire: () => warning("Smoke detected"),
  gas: () => warning("Gas detected"),
  flood: () => warning("Water leak"),
  fault: () => warning("Critical fault"),
  custom,
};

/** A blank new call; the Type step fills in its starting design. */
export const blankDefinition = (id: string): CallDefinition => ({
  id,
  name: "",
  enabled: true,
  priority: "normal",
  triggers: [],
  conditions: [],
  targets: { device_ids: [], user_ids: [] },
  ring: { timeout: 30, cooldown: 10, broadcast: false, escalation: null },
  options: { automation_only: false, audio_output: "speaker", single_screen: false },
  ...custom(),
});

/** The starting design of `type` applied to a new call (the name only if not set). */
export const applyType = (d: CallDefinition, type: CallType, previous: CallType | undefined): CallDefinition => {
  const info = CALL_TYPES[type];
  const keepName = d.name.trim() && (!previous || d.name !== CALL_TYPES[previous].label);
  return {
    ...d,
    ...STARTERS[type](),
    name: keepName ? d.name : info.label,
    priority: info.priority,
    options: { ...d.options, audio_output: info.audio ?? "speaker", single_screen: info.single ?? false },
  };
};
