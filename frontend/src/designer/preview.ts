// The phone of the designer and of the summary: frame, screen and the call
// screen as the app draws it (same zones, sizes in dp), with real contents
// from Home Assistant: live streams, camera pictures, entity states and
// rendered templates.
//
// Sizes mirror the app (calltrigger/src/screens/CallScreen.tsx and
// src/render): change both together.

import { LitElement, css, html, nothing, type TemplateResult } from "lit";
import type {
  Background,
  CallDefinition,
  HassEntity,
  HomeAssistant,
  Layout,
  Orientation,
  Row,
  ScreenElement,
  ScreenName,
  Zone,
} from "../types";
import { actionOf, blockInfo, sourceOf } from "./blocks.ts";
import type { PhoneModel } from "./devices/devices.ts";
import { ZONES, mainPage } from "./model.ts";

const FRAMES = import.meta.glob("./devices/frames/*.svg", { eager: true, query: "?url", import: "default" }) as Record<
  string,
  string
>;

export const TEXT_SIZES = { s: 14, m: 17, l: 22, xl: 30 } as const;
export const ZONE_LABELS: Record<Zone, string> = { top: "Top", middle: "Middle", bottom: "Bottom" };
const VALIGN = { top: "flex-start", center: "center", bottom: "flex-end" } as const;

export type Selection = { kind: "block" | "row" | "zone" | "background"; id: string } | null;

export interface PhoneView {
  hass: HomeAssistant;
  definition: CallDefinition;
  model: PhoneModel;
  screen: ScreenName;
  orientation: Orientation;
  /** Width and height available for the phone, in CSS px. */
  room: { width: number; height: number };
  /** The designer: drop targets, selection and row tools. */
  editable: boolean;
  selection: Selection;
}

/** The layout shown, and whether it is the automatic landscape one. */
export const shownLayout = (d: CallDefinition, screen: ScreenName, orientation: Orientation) => {
  const layouts = mainPage(d.screens[screen]);
  const custom = orientation === "landscape" ? layouts.landscape : null;
  return { layout: custom ?? layouts.portrait, automatic: orientation === "landscape" && !custom };
};

// Live streams use Home Assistant's own player, loaded with the picture cards.
let streamLoading: Promise<unknown> | undefined;
const loadCameraStream = (): void => {
  if (customElements.get("ha-camera-stream") || streamLoading) return;
  const helpers = (window as unknown as { loadCardHelpers?: () => Promise<{ createCardElement(c: object): unknown }> })
    .loadCardHelpers;
  streamLoading = helpers?.().then((h) => h.createCardElement({ type: "picture-entity", entity: "camera.none", camera_view: "live" }));
};

const picture = (state: HassEntity | undefined): string | undefined =>
  state?.attributes.entity_picture as string | undefined;

const placeholder = (text: string): TemplateResult => html`<div class="placeholder">${text}</div>`;

/** A camera as live stream, or a reason why it cannot be shown. */
const stream = (hass: HomeAssistant, entityId: string | undefined, fit: "contain" | "cover"): TemplateResult => {
  if (!entityId) return placeholder("Choose a camera");
  const state = hass.states[entityId];
  if (!state || state.state === "unavailable") return placeholder("Camera unavailable");
  loadCameraStream();
  return html`<ha-camera-stream .hass=${hass} .stateObj=${state} .fitMode=${fit} muted></ha-camera-stream>`;
};

const cameraPicture = (hass: HomeAssistant, entityId: string | undefined, fit: string): TemplateResult => {
  if (!entityId) return placeholder("Choose a camera");
  const url = picture(hass.states[entityId]);
  return url && hass.states[entityId]?.state !== "unavailable"
    ? html`<img src=${url} alt="" style="object-fit:${fit}" />`
    : placeholder("Camera unavailable");
};

const imageUrl = (hass: HomeAssistant, element: { image_entity?: string; url?: string }): string | undefined =>
  element.image_entity ? picture(hass.states[element.image_entity]) : element.url || undefined;

/** Text of a text or speech block: fixed, or its template rendered. */
const content = (v: PhoneView, element: ScreenElement): TemplateResult | string => {
  const source = sourceOf(v.definition, element);
  return source?.kind === "template"
    ? html`<cb-template .hass=${v.hass} .template=${source.template}></cb-template>`
    : (element.text ?? "");
};

const entityRow = (hass: HomeAssistant, entityId: string, showIcon: boolean): TemplateResult => {
  const state = hass.states[entityId];
  if (!state) return html`<div class="e-entity">${entityId || "Choose an entity"}</div>`;
  const format = (hass as unknown as { formatEntityState?: (s: HassEntity) => string }).formatEntityState;
  return html`<div class="e-entity">
    ${showIcon ? html`<ha-state-icon .hass=${hass} .stateObj=${state}></ha-state-icon>` : nothing}
    <span>${state.attributes.friendly_name ?? entityId}</span>
    <small>${format ? format(state) : state.state}</small>
  </div>`;
};

const elementView = (v: PhoneView, e: ScreenElement): TemplateResult => {
  const { hass, definition: d } = v;
  switch (e.type) {
    case "stream":
      return html`<div class="e-media" style="border-radius:${e.radius ?? 12}px">${stream(hass, e.camera_entity, e.fit ?? "contain")}</div>`;
    case "snapshot": {
      const source = sourceOf(d, e);
      return html`<div class="e-media" style="border-radius:${e.radius ?? 12}px">
        ${cameraPicture(hass, source?.kind === "snapshot" ? source.entity_id : undefined, "contain")}
      </div>`;
    }
    case "image": {
      const url = imageUrl(hass, e);
      return html`<div class="e-media" style="border-radius:${e.radius ?? 12}px">
        ${url ? html`<img src=${url} alt="" />` : placeholder("Choose an image")}
      </div>`;
    }
    case "text":
      return html`<div
        class="e-text"
        style="text-align:${e.align ?? "center"};font-size:${TEXT_SIZES[(e.size as keyof typeof TEXT_SIZES) ?? "m"]}px;font-weight:${e.weight ?? 400};color:${e.color ?? "#fff"}"
      >
        ${content(v, e)}
      </div>`;
    case "tts":
      return html`<div class="e-tts"><ha-icon icon="mdi:account-voice"></ha-icon><span>${content(v, e)}</span></div>`;
    case "entity":
      return entityRow(hass, e.entity_id ?? "", e.show_icon ?? true);
    case "entity_list": {
      const source = sourceOf(d, e);
      const ids = source?.kind === "active_entities" ? source.entity_ids : (e.entity_ids ?? []);
      const shown = source?.kind === "active_entities" ? ids.filter((id) => hass.states[id]?.state === source.state) : ids;
      return html`<div class="e-list">
        ${shown.length
          ? shown.map((id) => entityRow(hass, id, true))
          : html`<div class="e-entity muted">${ids.length ? `None ${source?.kind === "active_entities" ? source.state : ""} now` : "Choose the entities"}</div>`}
      </div>`;
    }
    case "countdown": {
      const s = e.seconds ?? 0;
      return html`<div
        class="e-count"
        style="text-align:${e.align ?? "center"};font-size:${TEXT_SIZES[(e.size as keyof typeof TEXT_SIZES) ?? "m"]}px;color:${e.color ?? "#fff"}"
      >
        ${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}
      </div>`;
    }
    case "spacer":
      return html`<div style="height:${typeof e.size === "number" ? e.size : 24}px"></div>`;
    case "divider":
      return html`<div class="e-divider" style="height:${e.thickness ?? 1}px;background:${e.color ?? "#fff"};opacity:${(e.opacity ?? 25) / 100}"></div>`;
    case "button": {
      const action = actionOf(d, e);
      return html`<div class="e-button" style="background:${e.color ?? "#2e7d32"};color:${e.text_color ?? "#fff"}">
        ${e.icon ? html`<ha-icon icon=${e.icon}></ha-icon>` : nothing}<span>${action?.label || "Button"}</span>
      </div>`;
    }
  }
};

const backgroundView = (v: PhoneView, background: Background | null | undefined): TemplateResult | typeof nothing => {
  if (!background) return nothing;
  const { hass } = v;
  const source = sourceOf(v.definition, background);
  const camera = background.type === "stream" ? background.camera_entity : source?.kind === "snapshot" ? source.entity_id : undefined;
  const url = background.type === "image" ? imageUrl(hass, background) : camera ? picture(hass.states[camera]) : undefined;
  const main =
    background.type === "stream"
      ? stream(hass, camera, "contain")
      : background.type === "snapshot"
        ? cameraPicture(hass, camera, "contain")
        : url
          ? html`<img src=${url} alt="" />`
          : placeholder("Choose an image");
  return html`<div class="bg">
    ${url ? html`<img class="bg-fill" src=${url} alt="" />` : nothing}
    <div class="bg-main">${main}</div>
    <div class="bg-dim" style="background:rgba(0,0,0,${(background.dim ?? 0) / 100})"></div>
  </div>`;
};

const isSelected = (v: PhoneView, kind: NonNullable<Selection>["kind"], id: string): boolean =>
  v.editable && v.selection?.kind === kind && v.selection.id === id;

const rowView = (v: PhoneView, row: Row, edit: boolean, number: number): TemplateResult => html`
  <div class="row ${isSelected(v, "row", row.id) ? "sel" : ""}" data-row=${row.id} style="align-items:${VALIGN[row.valign]}">
    ${row.columns.map((cell, column) =>
      cell
        ? html`<div
            class="blk ${isSelected(v, "block", cell.id) ? "sel" : ""}"
            style="flex-grow:${cell.span ?? 1}"
            data-blk=${edit ? cell.id : nothing}
            draggable=${edit ? "true" : nothing}
            tabindex=${edit ? 0 : nothing}
            role=${edit ? "button" : nothing}
            aria-label=${edit ? `${blockInfo(cell.type).label} block` : nothing}
          >
            <div class="in">${elementView(v, cell)}</div>
          </div>`
        : edit
          ? html`<div class="slot" data-slot="${row.id}:${column}" role="button" tabindex="0" aria-label="Empty column ${column + 1}, drop a block here">+</div>`
          : html`<div class="empty"></div>`,
    )}
    ${edit
      ? html`<div class="rowtools">
          <button draggable="true" data-rowdrag=${row.id} aria-label="Drag row ${number}"><ha-icon icon="mdi:drag"></ha-icon></button>
          <button data-rowact="select:${row.id}" aria-label="Settings of row ${number}"><ha-icon icon="mdi:cog"></ha-icon></button>
          <button data-rowact="up:${row.id}" aria-label="Move row ${number} up"><ha-icon icon="mdi:chevron-up"></ha-icon></button>
          <button data-rowact="down:${row.id}" aria-label="Move row ${number} down"><ha-icon icon="mdi:chevron-down"></ha-icon></button>
          <button data-rowact="delete:${row.id}" aria-label="Delete row ${number}"><ha-icon icon="mdi:delete"></ha-icon></button>
        </div>`
      : nothing}
  </div>
`;

const zoneView = (v: PhoneView, layout: Layout, zone: Zone, edit: boolean): TemplateResult => {
  const rows = layout.zones[zone];
  return html`<div class="zone z-${zone} ${isSelected(v, "zone", zone) ? "sel" : ""}" data-zone=${zone}>
    ${edit ? html`<span class="ztag">${ZONE_LABELS[zone]}</span>` : nothing}
    ${edit
      ? rows.length
        ? html`<div class="dz" data-dz="${zone}:0"></div>
            ${rows.map((row, i) => html`${rowView(v, row, true, i + 1)}<div class="dz" data-dz="${zone}:${i + 1}"></div>`)}`
        : html`<div class="dz fill" data-dz="${zone}:0">Drop blocks here</div>`
      : rows.map((row, i) => rowView(v, row, false, i + 1))}
  </div>`;
};

const round = (label: string, icon: string, color: string) =>
  html`<div class="round"><i style="background:${color}"><ha-icon icon=${icon}></ha-icon></i>${label}</div>`;

const controls = (screen: ScreenName, single: boolean) => {
  if (single) return html`${round("Decline", "mdi:phone-hangup", "#d32f2f")}${round("Confirm", "mdi:check", "#2e7d32")}`;
  return screen === "ringing"
    ? html`${round("Decline", "mdi:phone-hangup", "#d32f2f")}${round("Answer", "mdi:phone", "#2e7d32")}`
    : round("Hang up", "mdi:phone-hangup", "#d32f2f");
};

/** Size of the phone and its scale to fit `room`. */
export const phoneSize = (model: PhoneModel, orientation: Orientation, room: { width: number; height: number }) => {
  const land = orientation === "landscape";
  const width = land ? model.frame.height : model.frame.width;
  const height = land ? model.frame.width : model.frame.height;
  const scale = Math.min(1, room.width / width, Math.max(200, room.height) / height);
  return { width, height, scale };
};

export const phoneView = (v: PhoneView): TemplateResult => {
  const { model, orientation } = v;
  const land = orientation === "landscape";
  const { layout, automatic } = shownLayout(v.definition, v.screen, orientation);
  const edit = v.editable && !automatic;
  const buttons = controls(v.screen, !!v.definition.options.single_screen);
  const { width, height, scale } = phoneSize(model, orientation, v.room);
  const f = model.frame;
  // Landscape: the portrait frame turned counterclockwise (its top on the left).
  const screenBox = land
    ? { left: f.screen.y, top: f.width - f.screen.x - f.screen.width, width: f.screen.height, height: f.screen.width }
    : { left: f.screen.x, top: f.screen.y, width: f.screen.width, height: f.screen.height };
  const a = model.areas;
  const cut = a.cutout;
  const cutBox = land
    ? { left: cut.y, top: f.screen.width - cut.x - cut.width, width: cut.height, height: cut.width }
    : { left: cut.x, top: cut.y, width: cut.width, height: cut.height };
  const safe = land ? a.safe.landscape : a.safe.portrait;
  const frameUrl = f.image ? FRAMES[`./devices/frames/${f.image}`] : undefined;
  const head = html`<div class="head">
    <b>${v.definition.name || "Call name"}</b><span>${v.screen === "ringing" ? "Incoming call" : "Active call"}</span>
  </div>`;
  const zones = ZONES.map((zone) => zoneView(v, layout, zone, edit));
  return html`
    <div class="phone-box" style="width:${width * scale}px;height:${height * scale}px">
      <div class="phone" style="width:${width}px;height:${height}px;transform:scale(${scale})">
        ${frameUrl
          ? html`<img
              class="frame"
              src=${frameUrl}
              alt=""
              style="width:${f.width}px;height:${f.height}px;${land ? `transform:translate(0, ${f.width}px) rotate(-90deg)` : ""}"
            />`
          : html`<div class="frame plain" style="width:${width}px;height:${height}px;border-radius:${model.screen.corner_radius + 10}px"></div>`}
        <div
          class="screen ${edit ? "edit" : ""}"
          data-screen
          style="left:${screenBox.left}px;top:${screenBox.top}px;width:${screenBox.width}px;height:${screenBox.height}px;border-radius:${model.screen.corner_radius}px"
        >
          ${backgroundView(v, layout.background)}
          ${!land && a.status_bar ? html`<div class="sbar" style="height:${a.status_bar}px"><span>18:42</span><span>82%</span></div>` : nothing}
          ${land && automatic
            ? // The background on the left, the zones and the controls on one
              // shade reaching the edges of the screen (as the app draws it).
              html`<div class="call land auto" style="padding-left:${safe.left}px">
                <div class="media"></div>
                <div class="shade" style="padding:${safe.top}px ${safe.right}px ${safe.bottom}px 0">
                  <div class="side" style="width:${screenBox.width * 0.44}px">${head}${zones}</div>
                  <div class="ctrls">${buttons}</div>
                </div>
              </div>`
            : html`<div
                class="call ${land ? "land" : ""}"
                style="padding:${land ? safe.top : 0}px ${safe.right}px ${land ? safe.bottom : 0}px ${safe.left}px"
              >
                ${land
                  ? html`<div class="side">${head}${zones}</div><div class="ctrls">${buttons}</div>`
                  : html`${head}${zones}<div class="ctrls">${buttons}</div>`}
              </div>`}
          ${!land && a.navigation.height
            ? html`<div class="nbar" style="height:${a.navigation.height}px">
                ${a.navigation.kind === "gesture" ? html`<i></i>` : html`<span>◁</span><span>○</span><span>▢</span>`}
              </div>`
            : nothing}
          ${cut.kind !== "none"
            ? html`<span
                class="cut"
                style="left:${cutBox.left}px;top:${cutBox.top}px;width:${cutBox.width}px;height:${cutBox.height}px;border-radius:${Math.min(cutBox.width, cutBox.height) / 2}px"
              ></span>`
            : nothing}
        </div>
      </div>
    </div>
  `;
};

export const phoneStyles = css`
  .phone-box {
    position: relative;
    flex: none;
  }
  .phone {
    position: absolute;
    left: 0;
    top: 0;
    transform-origin: 0 0;
  }
  .frame {
    position: absolute;
    left: 0;
    top: 0;
    transform-origin: 0 0;
    pointer-events: none;
  }
  .frame.plain {
    background: #141416;
    box-shadow: inset 0 0 0 2px #4a4a4e;
  }
  .screen {
    position: absolute;
    overflow: hidden;
    background: #101418;
    color: #fff;
    display: flex;
    flex-direction: column;
    font-family: Roboto, "Noto Sans", sans-serif;
    line-height: 1.3;
  }
  .bg,
  .bg-main,
  .bg-dim {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }
  .bg {
    overflow: hidden;
  }
  .bg-fill {
    position: absolute;
    inset: -30px;
    width: calc(100% + 60px);
    height: calc(100% + 60px);
    object-fit: cover;
    filter: blur(24px) brightness(0.75);
  }
  .bg-main {
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .bg-main img {
    width: 100%;
    height: 100%;
    object-fit: contain;
    display: block;
  }
  /* The player keeps the camera proportions: centred, letterboxed. */
  .bg-main ha-camera-stream,
  .e-media ha-camera-stream {
    width: 100%;
    display: block;
  }
  .sbar {
    position: relative;
    flex: none;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 24px;
    font-size: 13px;
    font-weight: 500;
    z-index: 2;
  }
  .nbar {
    flex: none;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 64px;
    font-size: 15px;
    z-index: 2;
    opacity: 0.8;
  }
  .nbar i {
    width: 110px;
    height: 4px;
    border-radius: 2px;
    background: rgba(255, 255, 255, 0.8);
  }
  .cut {
    position: absolute;
    background: #000;
    z-index: 3;
  }
  .call {
    position: relative;
    z-index: 1;
    flex: 1;
    display: flex;
    flex-direction: column;
    min-height: 0;
  }
  .call.land {
    flex-direction: row;
  }
  .land .media {
    flex: 1;
  }
  .land .side {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .land.auto .shade {
    display: flex;
    background: rgba(0, 0, 0, 0.25);
  }
  .land.auto .side {
    flex: none;
  }
  .head {
    flex: none;
    text-align: center;
    padding: 24px 16px 0;
    text-shadow: 0 0 6px #000;
  }
  .head b {
    display: block;
    font-size: 22px;
    font-weight: 600;
  }
  .head span {
    font-size: 15px;
    opacity: 0.85;
  }
  .zone {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 0 16px;
  }
  .z-top {
    padding-top: 12px;
  }
  .z-middle {
    flex: 1;
    justify-content: center;
    overflow: auto;
    min-height: 0;
    padding-top: 8px;
    padding-bottom: 8px;
  }
  .edit .zone {
    gap: 0;
    border: 1px dashed rgba(255, 255, 255, 0.25);
    border-radius: 10px;
    margin: 4px 6px;
    padding: 20px 6px 4px;
    min-height: 48px;
  }
  .edit .zone.sel {
    border: 1px solid var(--primary-color);
  }
  .ztag {
    position: absolute;
    left: 6px;
    top: 3px;
    font-size: 11px;
    line-height: 15px;
    background: #2b3238;
    color: #cfd8dc;
    padding: 0 6px;
    border-radius: 7px;
  }
  .row {
    position: relative;
    display: flex;
    gap: 8px;
  }
  .edit .row {
    padding: 3px;
    border-radius: 8px;
    border: 1px dashed transparent;
  }
  .edit .row:hover {
    border-color: rgba(255, 255, 255, 0.35);
  }
  .edit .row.sel {
    border: 1px solid var(--primary-color);
  }
  .blk,
  .empty {
    position: relative;
    flex: 1 1 0;
    min-width: 0;
    display: flex;
  }
  .edit .blk {
    border-radius: 8px;
    outline: 2px solid transparent;
    cursor: pointer;
  }
  .edit .blk:hover {
    outline-color: rgba(79, 195, 247, 0.55);
  }
  .blk.sel {
    outline-color: var(--primary-color) !important;
  }
  .blk > .in {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    justify-content: center;
  }
  .slot {
    flex: 1 1 0;
    min-height: 44px;
    border: 1px dashed rgba(255, 255, 255, 0.4);
    border-radius: 8px;
    display: grid;
    place-items: center;
    font-size: 18px;
    color: rgba(255, 255, 255, 0.75);
    cursor: pointer;
  }
  .dragging .slot {
    background: rgba(79, 195, 247, 0.12);
  }
  .slot.over {
    background: rgba(79, 195, 247, 0.45);
    border-color: var(--primary-color);
  }
  .rowtools {
    position: absolute;
    right: 4px;
    top: -14px;
    display: none;
    gap: 3px;
    z-index: 4;
  }
  .edit .row:hover .rowtools,
  .edit .row:focus-within .rowtools,
  .edit .row.sel .rowtools {
    display: flex;
  }
  .rowtools button {
    width: 28px;
    height: 28px;
    border-radius: 14px;
    border: 0;
    background: var(--card-background-color, #fff);
    color: var(--primary-text-color);
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.3);
    display: grid;
    place-items: center;
    padding: 0;
    cursor: pointer;
    --mdc-icon-size: 16px;
  }
  .rowtools button[draggable] {
    cursor: grab;
  }
  .dz {
    height: 6px;
    border-radius: 4px;
    margin: 1px 0;
  }
  .dragging .dz {
    height: 14px;
    background: rgba(79, 195, 247, 0.15);
  }
  .dz.over {
    height: 26px;
    background: rgba(79, 195, 247, 0.55);
  }
  .dz.fill {
    flex: 1;
    min-height: 26px;
    display: grid;
    place-items: center;
    font-size: 12px;
    color: rgba(255, 255, 255, 0.55);
  }
  .ctrls {
    flex: none;
    display: flex;
    justify-content: space-evenly;
    padding: 24px 0;
  }
  .land .ctrls {
    flex-direction: column;
    justify-content: center;
    gap: 32px;
    padding: 0 24px;
  }
  .round {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    font-size: 14px;
    text-shadow: 0 0 6px #000;
  }
  .round i {
    width: 72px;
    height: 72px;
    border-radius: 36px;
    display: grid;
    place-items: center;
    --mdc-icon-size: 34px;
  }
  .placeholder {
    flex: 1;
    min-height: inherit;
    display: grid;
    place-items: center;
    font-size: 13px;
    color: rgba(255, 255, 255, 0.7);
    background: #263238;
    text-align: center;
    padding: 8px;
  }
  .bg-main .placeholder {
    height: 100%;
  }
  .e-media {
    position: relative;
    aspect-ratio: 16 / 9;
    overflow: hidden;
    background: #000;
    display: flex;
    align-items: center;
  }
  .e-media img {
    width: 100%;
    height: 100%;
    object-fit: contain;
    display: block;
  }
  .e-text {
    overflow-wrap: anywhere;
    text-shadow: 0 0 5px rgba(0, 0, 0, 0.6);
  }
  .e-tts {
    display: flex;
    gap: 8px;
    align-items: center;
    font-size: 14px;
    padding: 8px 10px;
    border-radius: 12px;
    background: rgba(255, 255, 255, 0.08);
    --mdc-icon-size: 18px;
  }
  .e-entity {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 10px 12px;
    border-radius: 12px;
    background: rgba(255, 255, 255, 0.1);
    font-size: 15px;
    --mdc-icon-size: 20px;
  }
  .e-entity small {
    margin-left: auto;
    opacity: 0.8;
    font-size: 14px;
  }
  .e-entity.muted {
    opacity: 0.7;
  }
  .e-list {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .e-count {
    font-variant-numeric: tabular-nums;
    font-weight: 500;
  }
  .e-divider {
    margin: 6px 0;
  }
  .e-button {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-height: 48px;
    border-radius: 24px;
    padding: 0 16px;
    font-weight: 600;
    font-size: 15px;
    --mdc-icon-size: 20px;
  }
`;

/** A template rendered by Home Assistant; the template itself while it renders empty or fails. */
export class CbTemplate extends LitElement {
  static override properties = {
    hass: { attribute: false },
    template: {},
    _result: { state: true },
  };

  declare hass: HomeAssistant;
  declare template: string;
  declare _result: string | undefined;
  private _unsubscribe?: Promise<() => void>;
  private _subscribed?: string;

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this._stop();
  }

  private _stop(): void {
    void this._unsubscribe?.then((unsubscribe) => unsubscribe()).catch(() => undefined);
    this._unsubscribe = undefined;
    this._subscribed = undefined;
  }

  protected override updated(): void {
    if (!this.hass || this._subscribed === this.template) return;
    this._stop();
    this._subscribed = this.template;
    this._result = undefined;
    this._unsubscribe = this.hass.connection.subscribeMessage<{ result?: unknown; error?: string }>(
      (message) => (this._result = message.error ? undefined : String(message.result ?? "")),
      { type: "render_template", template: this.template, report_errors: true },
    );
    this._unsubscribe.catch(() => (this._result = undefined));
  }

  protected override render() {
    return this._result?.trim() ? this._result : html`<span class="raw">${this.template}</span>`;
  }

  static override styles = css`
    .raw {
      opacity: 0.7;
      font-family: monospace;
      font-size: 0.8em;
    }
  `;
}

customElements.define("cb-template", CbTemplate);
