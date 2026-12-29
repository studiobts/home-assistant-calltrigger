// Properties of the selected block or background, as Home Assistant forms.
// Each form reads its data from the definition and writes back the element
// and the data source or action the element owns.

import type { FieldSchema, FormData } from "../components/form";
import { STREAM_PRO_NOTE, TTS_PRO_NOTE } from "../plans.ts";
import type { Action, Background, CallDefinition, DataSource, ScreenElement } from "../types";
import { actionOf, newBackground, sourceOf } from "./blocks.ts";
import { newId } from "./model.ts";

export interface PropertyForm {
  schema: FieldSchema[];
  data: FormData;
  labels: Record<string, string>;
  helpers?: Record<string, string>;
  /** The definition with the values of the form applied. */
  apply(value: FormData): CallDefinition;
}

/** Replace the element (same id) in the layout being edited. */
export type PutElement = (d: CallDefinition, element: ScreenElement) => CallDefinition;
export type PutBackground = (d: CallDefinition, background: Background | null) => CallDefinition;

const select = (entries: readonly (readonly [string, string])[]) => ({
  select: { mode: "dropdown", options: entries.map(([value, label]) => ({ value, label })) },
});

const ALIGN = select([
  ["left", "Left"],
  ["center", "Centre"],
  ["right", "Right"],
]);
const SIZE = select([
  ["s", "Small"],
  ["m", "Medium"],
  ["l", "Large"],
  ["xl", "Extra large"],
]);
const WEIGHT = select([
  ["400", "Regular"],
  ["500", "Medium"],
  ["700", "Bold"],
]);
const MODE = select([
  ["text", "Fixed text"],
  ["template", "Template (data of the call)"],
]);
const camera = { entity: { filter: { domain: "camera" } } };
const slider = (min: number, max: number, step = 1, unit?: string) => ({
  number: { min, max, step, mode: "slider", ...(unit ? { unit_of_measurement: unit } : {}) },
});

export const toRgb = (hex: string | undefined): number[] | undefined =>
  hex && /^#[0-9a-f]{6}$/i.test(hex) ? [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) : undefined;

export const toHex = (rgb: number[] | undefined, fallback: string): string =>
  Array.isArray(rgb) && rgb.length === 3 ? `#${rgb.map((c) => Math.round(c).toString(16).padStart(2, "0")).join("")}` : fallback;

const putSource = (d: CallDefinition, source: DataSource): CallDefinition => ({
  ...d,
  data_sources: d.data_sources.some((s) => s.id === source.id)
    ? d.data_sources.map((s) => (s.id === source.id ? source : s))
    : [...d.data_sources, source],
});

const putAction = (d: CallDefinition, action: Action): CallDefinition => ({
  ...d,
  actions: d.actions.map((a) => (a.id === action.id ? action : a)),
});

const without = (element: ScreenElement, ...keys: (keyof ScreenElement)[]): ScreenElement => {
  const copy = { ...element };
  for (const key of keys) delete copy[key];
  return copy;
};

/** Text and speech: a fixed text, or a template rendered when the call starts. */
const contentFields = (d: CallDefinition, e: ScreenElement, put: PutElement, look: FieldSchema[], lookData: FormData) => {
  const source = sourceOf(d, e);
  const template = source?.kind === "template" ? source.template : undefined;
  const mode = template !== undefined ? "template" : "text";
  return {
    schema: [
      { name: "mode", selector: MODE },
      mode === "template"
        ? { name: "template", selector: { template: {} } }
        : { name: "text", selector: { text: { multiline: true } } },
      ...look,
    ],
    data: { mode, text: e.text ?? "", template, ...lookData },
    apply: (v: FormData, style: Partial<ScreenElement>): CallDefinition => {
      if (v.mode === "template") {
        const value = mode === "template" ? (v.template ?? "") : (v.text ?? "");
        const id = source?.kind === "template" ? source.id : newId("text_");
        return put(putSource(d, { id, kind: "template", template: value }), { ...without(e, "text"), ...style, source: id });
      }
      const text = mode === "text" ? (v.text ?? "") : (v.template ?? "");
      return put(d, { ...without(e, "source"), ...style, text });
    },
  };
};

const look = (e: ScreenElement, withWeight: boolean) => ({
  schema: [
    { name: "align", selector: ALIGN },
    { name: "size", selector: SIZE },
    ...(withWeight ? [{ name: "weight", selector: WEIGHT }] : []),
    { name: "color", selector: { color_rgb: {} } },
  ],
  data: { align: e.align, size: e.size, weight: e.weight === undefined ? undefined : String(e.weight), color: toRgb(e.color) },
  style: (v: FormData): Partial<ScreenElement> => ({
    align: v.align,
    size: v.size,
    ...(withWeight ? { weight: Number(v.weight ?? 400) as 400 | 500 | 700 } : {}),
    color: toHex(v.color, e.color ?? "#ffffff"),
  }),
});

const LABELS: Record<string, string> = {
  camera_entity: "Camera",
  camera: "Camera",
  muted: "Muted",
  fit: "Fit",
  radius: "Corner radius",
  image_entity: "Image entity",
  url: "Or an image address",
  mode: "Content",
  text: "Text",
  template: "Template",
  align: "Alignment",
  size: "Size",
  weight: "Weight",
  color: "Colour",
  entity_id: "Entity",
  show_icon: "Show the icon",
  entity_ids: "Entities",
  state: "Only those in this state (optional)",
  seconds: "Seconds",
  height: "Height",
  thickness: "Thickness",
  opacity: "Opacity",
  label: "Label",
  icon: "Icon",
  text_color: "Text colour",
  kind: "When pressed",
  target: "Phone number or address",
  requires_code: "Ask for a code first (e.g. alarm PIN)",
  close_call_after: "End the call afterwards",
  require_confirm: "Ask for confirmation",
  require_biometric: "Require fingerprint or screen unlock",
  span: "Width in the row",
  type: "Type",
  dim: "Darken",
};

const HELPERS: Record<string, string> = {
  template:
    "Home Assistant template, rendered when the call starts. To show a variable passed by calltrigger.trigger_call, write its name: {{ message | default('Test') }}. The preview and test calls have no variables.",
  requires_code: "The code typed on the phone is sent as the code field of the action (e.g. alarm disarm), or is available to the script as {{ code }}.",
  state: "Shows only the entities in this state when the call starts, e.g. on or open.",
};

export const ACTION_KINDS: readonly (readonly [Action["kind"], string])[] = [
  ["perform", "Perform a Home Assistant action"],
  ["script", "Start a Home Assistant script"],
  ["acknowledge", "Take over (stop ringing elsewhere)"],
  ["hangup", "Hang up"],
  ["tel", "Call a phone number"],
  ["url", "Open a web page"],
];

export const blockForm = (d: CallDefinition, e: ScreenElement, put: PutElement): PropertyForm => {
  const base = { labels: LABELS, helpers: HELPERS };
  switch (e.type) {
    case "stream":
      return {
        ...base,
        helpers: { ...HELPERS, camera_entity: STREAM_PRO_NOTE },
        schema: [
          { name: "camera_entity", selector: camera },
          { name: "muted", selector: { boolean: {} } },
          { name: "fit", selector: select([["contain", "Whole picture"], ["cover", "Fill the block"]]) },
          { name: "radius", selector: slider(0, 48) },
        ],
        data: { camera_entity: e.camera_entity, muted: e.muted ?? true, fit: e.fit ?? "contain", radius: e.radius ?? 12 },
        apply: (v) => put(d, { ...e, camera_entity: v.camera_entity ?? "", muted: !!v.muted, fit: v.fit, radius: v.radius }),
      };
    case "snapshot": {
      const source = sourceOf(d, e);
      const entity = source?.kind === "snapshot" ? source.entity_id : "";
      return {
        ...base,
        schema: [
          { name: "camera", selector: camera },
          { name: "radius", selector: slider(0, 48) },
        ],
        data: { camera: entity, radius: e.radius ?? 12 },
        apply: (v) =>
          put(putSource(d, { id: e.source!, kind: "snapshot", entity_id: v.camera ?? "" }), { ...e, radius: v.radius }),
      };
    }
    case "image":
      return {
        ...base,
        schema: [
          { name: "image_entity", selector: { entity: { filter: { domain: "image" } } } },
          { name: "url", selector: { text: { type: "url" } } },
          { name: "radius", selector: slider(0, 48) },
        ],
        data: { image_entity: e.image_entity, url: e.url, radius: e.radius ?? 12 },
        apply: (v) =>
          put(d, { ...without(e, "image_entity", "url"), ...(v.image_entity ? { image_entity: v.image_entity } : {}), ...(v.url ? { url: v.url } : {}), radius: v.radius }),
      };
    case "text": {
      const l = look(e, true);
      const c = contentFields(d, e, put, l.schema, l.data);
      return { ...base, schema: c.schema, data: c.data, apply: (v) => c.apply(v, l.style(v)) };
    }
    case "tts": {
      const c = contentFields(d, e, put, [], {});
      return { ...base, helpers: { ...HELPERS, mode: TTS_PRO_NOTE }, schema: c.schema, data: c.data, apply: (v) => c.apply(v, {}) };
    }
    case "entity":
      return {
        ...base,
        schema: [
          { name: "entity_id", selector: { entity: {} } },
          { name: "show_icon", selector: { boolean: {} } },
        ],
        data: { entity_id: e.entity_id, show_icon: e.show_icon ?? true },
        apply: (v) => put(d, { ...e, entity_id: v.entity_id ?? "", show_icon: !!v.show_icon }),
      };
    case "entity_list": {
      const source = sourceOf(d, e);
      const filtered = source?.kind === "active_entities" ? source : undefined;
      return {
        ...base,
        schema: [
          { name: "entity_ids", selector: { entity: { multiple: true } } },
          { name: "state", selector: { text: {} } },
        ],
        data: { entity_ids: filtered?.entity_ids ?? e.entity_ids ?? [], state: filtered?.state ?? "" },
        apply: (v) => {
          const ids: string[] = v.entity_ids ?? [];
          const state = String(v.state ?? "").trim();
          if (!state) return put(d, { ...without(e, "source"), entity_ids: ids });
          const id = filtered?.id ?? newId("entities_");
          return put(putSource(d, { id, kind: "active_entities", entity_ids: ids, state }), { ...without(e, "entity_ids"), source: id });
        },
      };
    }
    case "countdown": {
      const l = look(e, false);
      return {
        ...base,
        schema: [{ name: "seconds", selector: { number: { min: 1, max: 86400, mode: "box", unit_of_measurement: "s" } } }, ...l.schema],
        data: { seconds: e.seconds ?? 30, ...l.data },
        apply: (v) => put(d, { ...e, seconds: Number(v.seconds ?? 30), ...l.style(v) }),
      };
    }
    case "spacer":
      return {
        ...base,
        schema: [{ name: "height", selector: slider(0, 400, 4, "dp") }],
        data: { height: typeof e.size === "number" ? e.size : 24 },
        apply: (v) => put(d, { ...e, size: Number(v.height ?? 24) }),
      };
    case "divider":
      return {
        ...base,
        schema: [
          { name: "thickness", selector: slider(1, 8, 1, "dp") },
          { name: "color", selector: { color_rgb: {} } },
          { name: "opacity", selector: slider(0, 100, 5, "%") },
        ],
        data: { thickness: e.thickness ?? 1, color: toRgb(e.color), opacity: e.opacity ?? 25 },
        apply: (v) => put(d, { ...e, thickness: v.thickness, color: toHex(v.color, e.color ?? "#ffffff"), opacity: v.opacity }),
      };
    case "button": {
      const action = actionOf(d, e)!;
      // With a single screen the Confirm button of the call takes it over.
      const kinds = ACTION_KINDS.filter(([kind]) => kind !== "acknowledge" || action.kind === kind || !d.options.single_screen);
      const appSide = action.kind === "tel" || action.kind === "url";
      return {
        ...base,
        schema: [
          { name: "label", selector: { text: {} } },
          { name: "icon", selector: { icon: {} } },
          { name: "color", selector: { color_rgb: {} } },
          { name: "text_color", selector: { color_rgb: {} } },
          { name: "kind", selector: select(kinds) },
          ...(appSide ? [{ name: "target", selector: { text: { type: action.kind === "tel" ? "tel" : "url" } } }] : []),
          ...(action.kind === "perform" || action.kind === "script" ? [{ name: "requires_code", selector: { boolean: {} } }] : []),
          { name: "close_call_after", selector: { boolean: {} } },
          { name: "require_confirm", selector: { boolean: {} } },
          { name: "require_biometric", selector: { boolean: {} } },
        ],
        data: {
          label: action.label,
          icon: e.icon,
          color: toRgb(e.color),
          text_color: toRgb(e.text_color),
          kind: action.kind,
          target: action.target,
          requires_code: action.requires_code ?? false,
          close_call_after: action.close_call_after ?? false,
          require_confirm: action.require_confirm ?? false,
          require_biometric: action.require_biometric ?? false,
        },
        apply: (v) => {
          const kind = v.kind as Action["kind"];
          const next: Action = {
            ...action,
            kind,
            label: v.label ?? "",
            target: kind === "tel" || kind === "url" ? (v.target ?? "") : undefined,
            perform: kind === "perform" ? action.perform : undefined,
            script: kind === "script" ? action.script : undefined,
            requires_code: kind === "perform" || kind === "script" ? !!v.requires_code : undefined,
            close_call_after: !!v.close_call_after,
            require_confirm: !!v.require_confirm,
            require_biometric: !!v.require_biometric,
          };
          const element = { ...e, icon: v.icon || undefined, color: toHex(v.color, e.color ?? "#2e7d32"), text_color: toHex(v.text_color, e.text_color ?? "#ffffff") };
          return put(putAction(d, next), element);
        },
      };
    }
  }
};

/** The Home Assistant action of a button, from the value of the ui_action selector. */
export const setPerform = (d: CallDefinition, e: ScreenElement, value: Record<string, unknown> | undefined): CallDefinition => {
  const name = typeof value?.perform_action === "string" ? value.perform_action : "";
  const perform = name
    ? {
        perform_action: name,
        ...(value?.target && Object.keys(value.target).length ? { target: value.target as Record<string, unknown> } : {}),
        ...(value?.data && Object.keys(value.data).length ? { data: value.data as Record<string, unknown> } : {}),
      }
    : undefined;
  return putAction(d, { ...actionOf(d, e)!, perform });
};

/** The Home Assistant script started by a button. */
export const setScript = (d: CallDefinition, e: ScreenElement, script: string | undefined): CallDefinition =>
  putAction(d, { ...actionOf(d, e)!, script: script || undefined });

export const backgroundForm = (d: CallDefinition, b: Background, put: PutBackground): PropertyForm => {
  const source = sourceOf(d, b);
  const cameraEntity = b.type === "stream" ? b.camera_entity : source?.kind === "snapshot" ? source.entity_id : undefined;
  return {
    labels: LABELS,
    helpers: { type: b.type === "stream" ? STREAM_PRO_NOTE : "", dim: "Keeps the texts readable over the picture." },
    schema: [
      { name: "type", selector: select([["snapshot", "Snapshot"], ["stream", "Live stream"], ["image", "Image"]]) },
      ...(b.type === "image"
        ? [
            { name: "image_entity", selector: { entity: { filter: { domain: "image" } } } },
            { name: "url", selector: { text: { type: "url" } } },
          ]
        : [{ name: "camera", selector: camera }]),
      ...(b.type === "stream" ? [{ name: "muted", selector: { boolean: {} } }] : []),
      { name: "dim", selector: slider(0, 80, 5, "%") },
    ],
    data: { type: b.type, camera: cameraEntity, image_entity: b.image_entity, url: b.url, muted: b.muted ?? true, dim: b.dim ?? 25 },
    apply: (v) => {
      if (v.type !== b.type) {
        const fresh = newBackground(v.type);
        const withSources = { ...d, data_sources: [...d.data_sources, ...fresh.sources] };
        return put(withSources, { ...fresh.background, dim: v.dim });
      }
      if (b.type === "snapshot") return put(putSource(d, { id: b.source!, kind: "snapshot", entity_id: v.camera ?? "" }), { ...b, dim: v.dim });
      if (b.type === "stream") return put(d, { ...b, camera_entity: v.camera ?? "", muted: !!v.muted, dim: v.dim });
      return put(d, { type: "image", ...(v.image_entity ? { image_entity: v.image_entity } : {}), ...(v.url ? { url: v.url } : {}), dim: v.dim });
    },
  };
};
