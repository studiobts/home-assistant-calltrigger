// Validation of each wizard step. Every check returns the list of problems
// to fix, written for the user; an empty list means the step is complete.
// Triggers, conditions, actions and templates are checked by Home Assistant
// itself, so its own error messages are shown.

import type { Background, CallDefinition, HomeAssistant, ScreenElement } from "../types";

export type StepId = "general" | "activation" | "recipients" | "data" | "actions" | "screens" | "summary";

const ID_PATTERN = /^[a-z0-9_]+$/;
const PHONE_PATTERN = /^\+?[0-9 ()-]{2,20}$/;

type Problems = string[];

interface ValidateConfigResult {
  [key: string]: { valid: boolean; error: string | null };
}

/** Ask Home Assistant to validate triggers, conditions or actions. */
const validateConfig = async (
  hass: HomeAssistant,
  config: Record<string, unknown>,
): Promise<ValidateConfigResult> => hass.callWS({ type: "validate_config", ...config });

/** Render a template once; return its error, if any. */
const templateError = (hass: HomeAssistant, template: string): Promise<string | undefined> =>
  new Promise((resolve) => {
    let unsubscribe: (() => void) | undefined;
    let done = false;
    const finish = (error?: string) => {
      if (done) return;
      done = true;
      unsubscribe?.();
      resolve(error);
    };
    hass.connection
      .subscribeMessage<{ result?: unknown; error?: string }>((message) => finish(message.error), {
        type: "render_template",
        template,
        report_errors: true,
        timeout: 3,
      })
      .then((unsub) => (done ? unsub() : (unsubscribe = unsub)))
      .catch((err: { message?: string }) => finish(err.message ?? String(err)));
  });

const general = (d: CallDefinition, existing: CallDefinition[], isNew: boolean): Problems => [
  ...(d.name.trim() ? [] : ["Enter a name."]),
  ...(ID_PATTERN.test(d.id) ? [] : ["The id may only contain lowercase letters, digits and _."]),
  ...(isNew && existing.some((other) => other.id === d.id) ? [`The id "${d.id}" is already used.`] : []),
];

const activation = async (hass: HomeAssistant, d: CallDefinition): Promise<Problems> => {
  if (d.options.automation_only) return [];
  if (!d.triggers.length) {
    return ['Add at least one trigger, or choose "Start this call only from automations".'];
  }
  const result = await validateConfig(hass, { triggers: d.triggers, conditions: d.conditions });
  return Object.entries(result)
    .filter(([, check]) => !check.valid)
    .map(([key, check]) => `${key === "triggers" ? "Triggers" : "Conditions"}: ${check.error}`);
};

const recipients = (d: CallDefinition): Problems => {
  const { ring } = d;
  const escalation = ring.escalation;
  return [
    ...((ring.timeout ?? 0) >= 5 ? [] : ["The ring timeout must be at least 5 seconds."]),
    ...(ring.cooldown === undefined || ring.cooldown < 0 ? ["Set the cooldown (0 for none)."] : []),
    ...(escalation && !escalation.targets.device_ids.length && !escalation.targets.user_ids.length
      ? ["Choose the devices or users of the escalation."]
      : []),
  ];
};

const data = async (hass: HomeAssistant, d: CallDefinition): Promise<Problems> => {
  const problems: Problems = [];
  const ids = d.data_sources.map((s) => s.id);
  d.data_sources.forEach((source, i) => {
    const name = source.id || `#${i + 1}`;
    if (!ID_PATTERN.test(source.id)) problems.push(`Data ${name}: the id may only contain lowercase letters, digits and _.`);
    if (ids.indexOf(source.id) !== i) problems.push(`Data ${name}: the id is used twice.`);
    if (source.kind === "snapshot" && !source.entity_id) problems.push(`Data ${name}: choose the camera.`);
    if (source.kind === "active_entities" && !source.entity_ids.length) problems.push(`Data ${name}: choose the entities.`);
    if (source.kind === "active_entities" && !source.state) problems.push(`Data ${name}: enter the active state.`);
    if (source.kind === "template" && !source.template.trim()) problems.push(`Data ${name}: enter the template.`);
  });
  const templates = d.data_sources.filter((s) => s.kind === "template" && s.template.trim());
  const errors = await Promise.all(
    templates.map((s) => (s.kind === "template" ? templateError(hass, s.template) : undefined)),
  );
  errors.forEach((error, i) => {
    // Variables passed by trigger_call are unknown here: only real errors count.
    if (error) problems.push(`Data ${templates[i].id}: ${error}`);
  });
  return problems;
};

const actions = async (hass: HomeAssistant, d: CallDefinition): Promise<Problems> => {
  const problems: Problems = [];
  const ids = d.actions.map((a) => a.id);
  for (const [i, action] of d.actions.entries()) {
    const name = action.label || `#${i + 1}`;
    if (!action.label.trim()) problems.push(`Action #${i + 1}: enter a label.`);
    if (!ID_PATTERN.test(action.id)) problems.push(`Action ${name}: the id may only contain lowercase letters, digits and _.`);
    if (ids.indexOf(action.id) !== i) problems.push(`Action ${name}: the id is used twice.`);
    if (!action.visible_in?.length) problems.push(`Action ${name}: choose the screens where it is shown.`);
    if (action.kind === "tel" && !PHONE_PATTERN.test(action.target ?? "")) problems.push(`Action ${name}: enter a valid phone number.`);
    if (action.kind === "url" && !/^https?:\/\/\S+$/.test(action.target ?? "")) problems.push(`Action ${name}: enter a link starting with http:// or https://.`);
    if (action.kind === "script") {
      if (!action.sequence?.length) {
        problems.push(`Action ${name}: add at least one Home Assistant action.`);
      } else {
        const result = await validateConfig(hass, { actions: action.sequence });
        if (!result.actions.valid) problems.push(`Action ${name}: ${result.actions.error}`);
      }
    }
  }
  return problems;
};

/** Problem of one screen element, or null if it is complete. */
const elementProblem = (element: ScreenElement | Background, d: CallDefinition): string | null => {
  const source = (kind: string) => d.data_sources.find((s) => s.id === element.source && s.kind === kind);
  switch (element.type) {
    case "stream":
      return element.camera_entity ? null : "choose the camera of the stream";
    case "snapshot":
      return source("snapshot") ? null : "choose the snapshot data source";
    case "image":
      return element.image_entity || element.url ? null : "choose an image entity or enter an image URL";
    case "text":
    case "tts":
      return source("template") || element.text?.trim() ? null : "choose a data source or enter a text";
    case "entity":
      return element.entity_id ? null : "choose the entity";
    case "entity_list":
      return source("active_entities") || element.entity_ids?.length ? null : "choose a data source or the entities";
    case "countdown":
      return (element.seconds ?? 0) > 0 ? null : "enter the seconds";
    case "button":
      return d.actions.some((a) => a.id === element.action_id) ? null : "choose an existing action";
    default:
      return null;
  }
};

const screens = (d: CallDefinition): Problems => {
  const problems: Problems = [];
  for (const [screen, label] of [["ringing", "Ringing"], ["active", "Active call"]] as const) {
    const background = d.screens[screen]?.background;
    const backgroundProblem = background ? elementProblem(background, d) : null;
    if (backgroundProblem) problems.push(`${label}, background: ${backgroundProblem}.`);
    (d.screens[screen]?.rows ?? []).forEach((row, r) =>
      row.columns.forEach((column, c) => {
        const problem = elementProblem(column.element, d);
        if (problem) problems.push(`${label}, row ${r + 1}, column ${c + 1}: ${problem}.`);
      }),
    );
  }
  return problems;
};

/** Problems of one step. */
export const validateStep = async (
  step: StepId,
  hass: HomeAssistant,
  d: CallDefinition,
  existing: CallDefinition[],
  isNew: boolean,
): Promise<Problems> => {
  switch (step) {
    case "general":
      return general(d, existing, isNew);
    case "activation":
      return activation(hass, d);
    case "recipients":
      return recipients(d);
    case "data":
      return data(hass, d);
    case "actions":
      return actions(hass, d);
    case "screens":
      return screens(d);
    case "summary":
      return [];
  }
};
