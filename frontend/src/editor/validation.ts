// Validation of each wizard step. Every check returns the list of problems
// to fix, written for the user; an empty list means the step is complete.
// Triggers, conditions, actions and templates are checked by Home Assistant
// itself, so its own error messages are shown.

import { actionOf, blockInfo, layoutsOf, savedForm, screensOf, sourceOf } from "../designer/blocks.ts";
import { ZONES } from "../designer/model.ts";
import { ZONE_LABELS } from "../designer/preview";
import type { Background, CallDefinition, HomeAssistant, ScreenElement, ScreenName } from "../types";

export type StepId = "type" | "general" | "activation" | "recipients" | "design" | "summary";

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
  const { ring, targets } = d;
  const escalation = ring.escalation;
  return [
    ...(targets.all === undefined ? ["Choose the recipients: every paired device or chosen devices and users."] : []),
    ...(targets.all === false && !targets.device_ids.length && !targets.user_ids.length
      ? ["Choose the devices or users that receive the call."]
      : []),
    ...((ring.timeout ?? 0) >= 5 ? [] : ["The ring timeout must be at least 5 seconds."]),
    ...(ring.cooldown === undefined || ring.cooldown < 0 ? ["Set the cooldown (0 for none)."] : []),
    ...(escalation && !escalation.targets.device_ids.length && !escalation.targets.user_ids.length
      ? ["Choose the devices or users of the escalation."]
      : []),
  ];
};

/** Problem of one block or background, or null if it is complete. */
const blockProblem = (e: ScreenElement | Background, d: CallDefinition): string | null => {
  const source = sourceOf(d, e);
  switch (e.type) {
    case "stream":
      return e.camera_entity ? null : "choose the camera";
    case "snapshot":
      return source?.kind === "snapshot" && source.entity_id ? null : "choose the camera";
    case "image":
      return e.image_entity || e.url ? null : "choose an image entity or enter an image address";
    case "text":
    case "tts":
      return (source?.kind === "template" ? source.template : e.text)?.trim() ? null : "enter the text";
    case "entity":
      return e.entity_id ? null : "choose the entity";
    case "entity_list":
      return (source?.kind === "active_entities" ? source.entity_ids : e.entity_ids)?.length ? null : "choose the entities";
    case "countdown":
      return (e.seconds ?? 0) > 0 ? null : "enter the seconds";
    case "button": {
      const action = actionOf(d, e);
      if (!action?.label.trim()) return "enter the label";
      if (action.kind === "perform" && !action.perform?.perform_action) return "choose the action";
      if (action.kind === "script" && !action.script) return "choose the script";
      if (action.kind === "tel" && !PHONE_PATTERN.test(action.target ?? "")) return "enter a valid phone number";
      if (action.kind === "url" && !/^https?:\/\/\S+$/.test(action.target ?? "")) return "enter an address starting with http:// or https://";
      return null;
    }
    default:
      return null;
  }
};

const SCREEN_LABELS: Record<ScreenName, string> = { ringing: "Ringing", active: "Active call" };

const design = async (hass: HomeAssistant, draft: CallDefinition): Promise<Problems> => {
  const problems: Problems = [];
  const d = savedForm(draft);
  for (const screen of screensOf(d)) {
    const screenLabel = SCREEN_LABELS[screen];
    const { pages } = d.screens[screen];
    for (const layout of layoutsOf(d.screens[screen])) {
      const index = pages.findIndex((p) => p.portrait === layout || p.landscape === layout);
      const page = pages.length > 1 ? `, page ${index + 1}` : "";
      const where = `${screenLabel}${page}${layout === pages[index].landscape ? " (landscape)" : ""}`;
      const background = layout.background ? blockProblem(layout.background, d) : null;
      if (background) problems.push(`${where}, background: ${background}.`);
      for (const zone of ZONES) {
        layout.zones[zone].forEach((row, r) =>
          row.columns.forEach((cell) => {
            const problem = cell && blockProblem(cell, d);
            if (problem) problems.push(`${where}, ${ZONE_LABELS[zone].toLowerCase()} zone, row ${r + 1}, ${blockInfo(cell.type).label}: ${problem}.`);
          }),
        );
      }
    }
  }
  const templates = d.data_sources.filter((s) => s.kind === "template" && s.template.trim());
  const errors = await Promise.all(templates.map((s) => (s.kind === "template" ? templateError(hass, s.template) : undefined)));
  // Variables passed by trigger_call are unknown here: only real errors count.
  errors.forEach((error, i) => error && problems.push(`Template "${templates[i].kind === "template" ? templates[i].template : ""}": ${error}`));
  problems.push(...missingScripts(hass, d).map((script) => `The script ${script} does not exist anymore.`));
  for (const a of d.actions) {
    const name = a.kind === "perform" ? a.perform?.perform_action : undefined;
    const [domain, service] = name?.split(".") ?? [];
    if (name && !hass.services[domain]?.[service]) problems.push(`The action ${name} of the button ${a.label} does not exist in Home Assistant.`);
  }
  return problems;
};

/** Scripts of the buttons that do not exist in Home Assistant (deleted or renamed). */
export const missingScripts = (hass: HomeAssistant, d: CallDefinition): string[] =>
  d.actions.filter((a) => a.kind === "script" && a.script && !hass.states[a.script]).map((a) => a.script!);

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
    case "design":
      return design(hass, d);
    case "type":
    case "summary":
      return [];
  }
};
