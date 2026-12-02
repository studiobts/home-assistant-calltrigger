// Phone models of the designer preview: the catalog (catalog.json), the
// phones paired with Home Assistant and the favourites.

import type { Device, Hardware } from "../../types";

export interface Insets {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export interface PhoneModel {
  id: string;
  name: string;
  manufacturer: string;
  platform: "android" | "ios";
  form: "phone" | "tablet";
  year: number;
  /** Model reported by the phone (Android Build.MODEL, iOS identifier); `*` ends a prefix. */
  model_ids: string[];
  screen: {
    width_dp: number;
    height_dp: number;
    density: number;
    width_px: number;
    height_px: number;
    inches: number;
    corner_radius: number;
  };
  areas: {
    cutout: { kind: "none" | "hole" | "notch" | "island"; x: number; y: number; width: number; height: number };
    status_bar: number;
    navigation: { kind: "none" | "gesture" | "buttons"; height: number };
    safe: { portrait: Insets; landscape: Insets };
  };
  /** Image drawn around the screen (null: a plain frame), its size and the screen in it, in dp. */
  frame: {
    image: string | null;
    width: number;
    height: number;
    screen: { x: number; y: number; width: number; height: number };
  };
}

export interface Catalog {
  models: PhoneModel[];
}

const matches = (pattern: string, model: string): boolean => {
  const p = pattern.toLowerCase();
  const m = model.toLowerCase();
  return p.endsWith("*") ? m.startsWith(p.slice(0, -1)) : m === p;
};

export const matchModel = (catalog: Catalog, hardware: Hardware): PhoneModel | null =>
  catalog.models.find((model) => model.model_ids.some((id) => matches(id, hardware.model))) ?? null;

/** A phone missing from the catalog, drawn from the metrics it reported, with a plain frame. */
export const modelFromHardware = (id: string, hardware: Hardware): PhoneModel => {
  const { width_dp, height_dp, density, insets } = hardware.screen;
  const bezel = 10;
  return {
    id,
    name: hardware.model,
    manufacturer: hardware.manufacturer,
    platform: "android",
    form: "phone",
    year: 0,
    model_ids: [hardware.model],
    screen: {
      width_dp,
      height_dp,
      density,
      width_px: Math.round(width_dp * density),
      height_px: Math.round(height_dp * density),
      inches: 0,
      corner_radius: 16,
    },
    areas: {
      cutout: { kind: "none", x: 0, y: 0, width: 0, height: 0 },
      status_bar: insets.top,
      navigation: { kind: insets.bottom ? "buttons" : "none", height: insets.bottom },
      safe: {
        portrait: insets,
        landscape: { top: 0, bottom: 0, left: insets.top, right: insets.bottom },
      },
    },
    frame: {
      image: null,
      width: width_dp + 2 * bezel,
      height: height_dp + 2 * bezel,
      screen: { x: bezel, y: bezel, width: width_dp, height: height_dp },
    },
  };
};

export interface SelectorEntry {
  /** Value of the selector: `device:<id>` or `model:<id>`. */
  value: string;
  label: string;
  model: PhoneModel;
}

/** The phone selector: the paired phones, then the favourites not already listed. */
export const selectorEntries = (catalog: Catalog, devices: Device[], favorites: string[]): SelectorEntry[] => {
  const registered: SelectorEntry[] = devices
    .filter((device) => device.hardware && !device.revoked)
    .map((device) => {
      const hardware = device.hardware!;
      const model = matchModel(catalog, hardware) ?? modelFromHardware(`device_${device.id}`, hardware);
      return { value: `device:${device.id}`, label: `${device.name} · ${model.name}`, model };
    });
  const shown = new Set(registered.map((entry) => entry.model.id));
  const starred = favorites
    .map((id) => catalog.models.find((model) => model.id === id))
    .filter((model): model is PhoneModel => !!model && !shown.has(model.id))
    .map((model) => ({ value: `model:${model.id}`, label: model.name, model }));
  return [...registered, ...starred];
};

export interface ModelFilter {
  text?: string;
  manufacturer?: string;
  platform?: string;
  form?: string;
  minInches?: number;
  maxInches?: number;
}

export const searchModels = (catalog: Catalog, filter: ModelFilter): PhoneModel[] => {
  const text = filter.text?.trim().toLowerCase();
  return catalog.models.filter(
    (model) =>
      (!text || `${model.manufacturer} ${model.name}`.toLowerCase().includes(text)) &&
      (!filter.manufacturer || model.manufacturer === filter.manufacturer) &&
      (!filter.platform || model.platform === filter.platform) &&
      (!filter.form || model.form === filter.form) &&
      (filter.minInches === undefined || model.screen.inches >= filter.minInches) &&
      (filter.maxInches === undefined || model.screen.inches <= filter.maxInches),
  );
};
