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

/** Same, in a call with a single screen. */
export const SPEECH_SINGLE_NOTE =
  "Speech is read aloud only after a call is answered, on its second screen: with a single screen the phone just shows the text. Use a Text block.";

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

/** The screens to design: only the ringing one when the call has a single screen. */
export const screensOf = (d: CallDefinition): readonly ScreenName[] => (d.options.single_screen ? ["ringing"] : SCREENS);

/**
 * Remove the data sources and actions no block uses; set `visible_in` of each
 * action to the screens where its button is.
 */
export const prune = (d: CallDefinition): CallDefinition => {
  const sources = new Set<string>();
  const buttonScreens = new Map<string, ScreenName[]>();
  for (const name of SCREENS) {
    for (const layout of layoutsOf(d.screens[name])) {
      if (layout.background?.source) sources.add(layout.background.source);
      for (const element of elementsOf(layout)) {
        if (element.source) sources.add(element.source);
        if (element.action_id) {
          const list = buttonScreens.get(element.action_id) ?? [];
          if (!list.includes(name)) list.push(name);
          buttonScreens.set(element.action_id, list);
        }
      }
    }
  }
  return {
    ...d,
    data_sources: d.data_sources.filter((s) => sources.has(s.id)),
    actions: d.actions.filter((a) => buttonScreens.has(a.id)).map((a) => ({ ...a, visible_in: buttonScreens.get(a.id) })),
  };
};

/**
 * The definition as it is saved. While editing, a call switched to a single
 * screen keeps its active screen, so switching back loses nothing; saving
 * replaces it with the copy of the ringing screen Home Assistant keeps for the
 * older app versions (validation.py), without the blocks only it used.
 */
export const savedForm = (d: CallDefinition): CallDefinition =>
  d.options.single_screen
    ? prune({ ...d, screens: { ringing: d.screens.ringing, active: structuredClone(d.screens.ringing) } })
    : d;
