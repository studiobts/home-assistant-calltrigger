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

export type Trigger =
  | { kind: "state"; entity_id: string; from?: string; to?: string }
  | { kind: "numeric"; entity_id: string; above?: number; below?: number }
  | { kind: "pressed"; entity_id: string }
  | { kind: "event"; event_type: string; event_data?: Record<string, unknown> };

export type Condition =
  | { kind: "state"; entity_id: string; state: string }
  | { kind: "time"; after?: string; before?: string };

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

export type ActionKind = "service" | "acknowledge" | "hangup" | "tel" | "url";

export interface Action {
  id: string;
  kind: ActionKind;
  label: string;
  icon?: string;
  style?: "primary" | "secondary" | "danger";
  service?: string;
  data?: Record<string, unknown>;
  code_field?: string;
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

export interface Screen {
  rows: Row[];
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
  options: { preview_on_lock_screen?: boolean; preview_stream_entity?: string };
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
