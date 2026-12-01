// Types mirroring schema/call-definition.schema.json and the WebSocket API.

/** Minimal view of the `hass` object passed by Home Assistant to panels. */
export interface HassEntity {
  entity_id: string;
  state: string;
  attributes: Record<string, unknown> & { friendly_name?: string };
}

export interface HomeAssistant {
  states: Record<string, HassEntity>;
  services: Record<string, Record<string, unknown>>;
  user: { id: string; name: string; is_admin: boolean };
  language: string;
  callWS<T>(msg: Record<string, unknown>): Promise<T>;
  /** Loads the frontend strings of a panel (e.g. "config"). */
  loadFragmentTranslation(fragment: string): Promise<unknown>;
  connection: {
    subscribeMessage<T>(callback: (message: T) => void, msg: Record<string, unknown>): Promise<() => void>;
  };
}

/** Settings of the whole installation, sent to the phones with their config. */
export interface Settings {
  stream: {
    /** Null: the player default. */
    hls_buffer_ms: number | null;
    hls_live_offset_ms: number | null;
    webrtc_port: { enabled: boolean; host: string; port: number };
  };
}

/** The panel description Home Assistant passes to the panel element. */
export interface PanelInfo {
  config: { version?: string };
}

export type CallType =
  | "doorbell"
  | "intrusion"
  | "person"
  | "fire"
  | "gas"
  | "flood"
  | "sos"
  | "gate"
  | "fault"
  | "delivery"
  | "custom";

export type Priority = "critical" | "high" | "normal";

/** Home Assistant automation formats, edited with the native editors. */
export type Trigger = Record<string, unknown>;
export type Condition = Record<string, unknown>;
export type ActionStep = Record<string, unknown>;

export interface Targets {
  device_ids: string[];
  user_ids: string[];
}

export interface Ring {
  timeout?: number;
  cooldown?: number;
  ringtone?: string;
  broadcast?: boolean;
  escalation?: { targets: Targets; timeout?: number } | null;
}

export type DataSource =
  | { id: string; kind: "snapshot"; entity_id: string }
  | { id: string; kind: "template"; template: string }
  | { id: string; kind: "active_entities"; entity_ids: string[]; state?: string };

export type ActionKind = "script" | "acknowledge" | "hangup" | "tel" | "url";

export interface Action {
  id: string;
  kind: ActionKind;
  label: string;
  icon?: string;
  style?: "primary" | "secondary" | "danger";
  /** kind "script": Home Assistant action sequence. */
  sequence?: ActionStep[];
  /** The app asks for a code, available to the sequence as {{ code }}. */
  requires_code?: boolean;
  /** kind "tel" / "url": phone number or link. */
  target?: string;
  visible_in?: ("ringing" | "active")[];
  require_confirm?: boolean;
  require_biometric?: boolean;
  close_call_after?: boolean;
  device_ids?: string[];
}

export type ElementType =
  | "stream"
  | "snapshot"
  | "image"
  | "text"
  | "tts"
  | "entity"
  | "entity_list"
  | "countdown"
  | "spacer"
  | "divider"
  | "button";

/** A screen element. Which fields apply depends on `type` (see schema). */
export interface ScreenElement {
  type: ElementType;
  camera_entity?: string;
  muted?: boolean;
  source?: string;
  image_entity?: string;
  url?: string;
  text?: string;
  style?: "title" | "body" | "warning";
  entity_id?: string;
  entity_ids?: string[];
  seconds?: number;
  action_id?: string;
}

export interface Column {
  span?: number;
  element: ScreenElement;
}

export interface Row {
  height?: number;
  columns: Column[];
}

/** Full-screen media behind a screen (fields as the element of the same type). */
export interface Background {
  type: "stream" | "snapshot" | "image";
  camera_entity?: string;
  muted?: boolean;
  source?: string;
  image_entity?: string;
  url?: string;
}

export interface Screen {
  rows: Row[];
  background?: Background;
}

export type ScreenName = "ringing" | "active";

export interface CallDefinition {
  id: string;
  name: string;
  enabled: boolean;
  type: CallType;
  priority: Priority;
  triggers: Trigger[];
  conditions: Condition[];
  targets: Targets;
  ring: Ring;
  data_sources: DataSource[];
  screens: Record<ScreenName, Screen>;
  actions: Action[];
  options: {
    preview_on_lock_screen?: boolean;
    preview_stream_entity?: string;
    /** No triggers: the call is started only by automations (trigger_call). */
    automation_only?: boolean;
  };
}

export interface Device {
  id: string;
  user_id: string;
  name: string;
  platform: string;
  app_version: string;
  plan: string;
  capabilities: Record<string, unknown>;
  /** False when the phone could not register for push: it cannot ring. */
  push_ready: boolean;
  revoked: boolean;
  registered_at: string;
  last_seen: string;
}

export interface CallRecord {
  id: string;
  definition_id: string;
  state: string;
  started_at: string;
  ended_at: string | null;
  device_ids: string[];
  answered_by: string | null;
}

export interface HaUser {
  id: string;
  name: string;
  system_generated: boolean;
  is_active: boolean;
}
