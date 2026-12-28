// The blocks of the designer and the data sources and actions they own.
// A text in template mode, a speech, a snapshot and a filtered entity list
// read their content through a data source; a button runs an action. Blocks
// create them, and whatever no block uses any more goes (see `prune`).

import type {
  Action,
  Background,
  CallDefinition,
  DataSource,
  ElementType,
  Layout,
  Screen,
  ScreenElement,
  ScreenLayouts,
  ScreenName,
} from "../types";
import { elementsOf, newId } from "./model.ts";

export interface BlockInfo {
  type: ElementType;
  label: string;
  icon: string;
}

export const BLOCKS: readonly BlockInfo[] = [
  { type: "stream", label: "Live stream", icon: "mdi:video" },
  { type: "snapshot", label: "Snapshot", icon: "mdi:camera" },
  { type: "image", label: "Image", icon: "mdi:image" },
  { type: "text", label: "Text", icon: "mdi:format-text" },
  { type: "tts", label: "Speech", icon: "mdi:account-voice" },
  { type: "entity", label: "Entity", icon: "mdi:shape" },
  { type: "entity_list", label: "Entity list", icon: "mdi:format-list-bulleted" },
  { type: "countdown", label: "Countdown", icon: "mdi:timer-outline" },
  { type: "spacer", label: "Spacer", icon: "mdi:arrow-expand-vertical" },
  { type: "divider", label: "Divider", icon: "mdi:minus" },
  { type: "button", label: "Button", icon: "mdi:gesture-tap-button" },
];

export const blockInfo = (type: ElementType): BlockInfo => BLOCKS.find((b) => b.type === type)!;

/**
 * Whether a block can be added to a screen. The app reads a speech aloud only
 * once the call is answered; calls saved with one on the ringing screen stay
 * valid, and the app shows its text there.
 */
export const canAdd = (type: ElementType, screen: ScreenName): boolean => !(type === "tts" && screen === "ringing");

export const SPEECH_RINGING_NOTE =
  "Speech is read aloud only after the call is answered: while ringing the phone just shows the text. Use a Text block here, and Speech on the active call screen.";

export const BACKGROUND_TYPES: readonly (readonly [Background["type"], string])[] = [
  ["snapshot", "Snapshot"],
  ["stream", "Live stream"],
  ["image", "Image"],
];

/** What a new block brings: its element and the data sources and actions it owns. */
export interface NewBlock {
  element: ScreenElement;
  sources: DataSource[];
  actions: Action[];
}

const DEFAULTS: Record<ElementType, Partial<ScreenElement>> = {
  stream: { camera_entity: "", muted: true, fit: "contain", radius: 12 },
  snapshot: { radius: 12 },
  image: { image_entity: "", radius: 12 },
  text: { text: "Text", align: "center", size: "l", weight: 500, color: "#ffffff" },
  tts: { text: "" },
  entity: { entity_id: "", show_icon: true },
  entity_list: { entity_ids: [] },
  countdown: { seconds: 30, align: "center", size: "m", color: "#ffffff" },
  spacer: { size: 24 },
  divider: { color: "#ffffff", opacity: 25, thickness: 1 },
  button: { icon: "mdi:gesture-tap", color: "#2e7d32", text_color: "#ffffff" },
};

export const newSnapshotSource = (entityId = ""): DataSource => ({
  id: newId("snapshot_"),
  kind: "snapshot",
  entity_id: entityId,
});

export const newBlock = (type: ElementType): NewBlock => {
  const element: ScreenElement = { id: newId("b"), type, ...structuredClone(DEFAULTS[type]) };
  if (type === "snapshot") {
    const source = newSnapshotSource();
    return { element: { ...element, source: source.id }, sources: [source], actions: [] };
  }
  if (type === "button") {
    const action: Action = { id: newId("action_"), kind: "perform", label: "Button" };
    return { element: { ...element, action_id: action.id }, sources: [], actions: [action] };
  }
  return { element, sources: [], actions: [] };
};

export const newBackground = (type: Background["type"]): { background: Background; sources: DataSource[] } => {
  if (type === "snapshot") {
    const source = newSnapshotSource();
    return { background: { type, source: source.id, dim: 25 }, sources: [source] };
  }
  return { background: type === "stream" ? { type, camera_entity: "", muted: true, dim: 25 } : { type, image_entity: "", dim: 25 }, sources: [] };
};

export const sourceOf = (d: CallDefinition, element: { source?: string }): DataSource | undefined =>
  d.data_sources.find((s) => s.id === element.source);

export const actionOf = (d: CallDefinition, element: ScreenElement): Action | undefined =>
  d.actions.find((a) => a.id === element.action_id);

export const pageLayoutsOf = (page: ScreenLayouts): Layout[] => [page.portrait, ...(page.landscape ? [page.landscape] : [])];

/** Every layout of a screen: portrait and custom landscape of each page. */
export const layoutsOf = (screen: Screen): Layout[] => screen.pages.flatMap(pageLayoutsOf);

const SCREENS: readonly ScreenName[] = ["ringing", "active"];

/**
 * Remove the data sources and actions no block uses; set `visible_in` of each
 * action to the screens where its button is.
 */
export const prune = (d: CallDefinition): CallDefinition => {
  const sources = new Set<string>();
  const screensOf = new Map<string, ScreenName[]>();
  for (const name of SCREENS) {
    for (const layout of layoutsOf(d.screens[name])) {
      if (layout.background?.source) sources.add(layout.background.source);
      for (const element of elementsOf(layout)) {
        if (element.source) sources.add(element.source);
        if (element.action_id) {
          const list = screensOf.get(element.action_id) ?? [];
          if (!list.includes(name)) list.push(name);
          screensOf.set(element.action_id, list);
        }
      }
    }
  }
  return {
    ...d,
    data_sources: d.data_sources.filter((s) => sources.has(s.id)),
    actions: d.actions.filter((a) => screensOf.has(a.id)).map((a) => ({ ...a, visible_in: screensOf.get(a.id) })),
  };
};
