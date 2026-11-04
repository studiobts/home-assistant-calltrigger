// Small template helpers for form fields. They keep the editor sections short
// and consistent: every helper renders a labelled input and reports the new
// value through a callback.

import { html, nothing, type TemplateResult } from "lit";
import type { HomeAssistant } from "../types";

type Change<T> = (value: T) => void;

export const textField = (
  label: string,
  value: string | undefined,
  onChange: Change<string>,
  opts: { placeholder?: string; disabled?: boolean } = {},
): TemplateResult => html`
  <label class="field grow">
    ${label}
    <input
      .value=${value ?? ""}
      placeholder=${opts.placeholder ?? ""}
      ?disabled=${opts.disabled}
      @change=${(e: Event) => onChange((e.target as HTMLInputElement).value)}
    />
  </label>
`;

/** Number field: an empty input reports `undefined`. */
export const numberField = (
  label: string,
  value: number | undefined,
  onChange: Change<number | undefined>,
  opts: { min?: number; step?: number } = {},
): TemplateResult => html`
  <label class="field">
    ${label}
    <input
      type="number"
      .value=${value === undefined ? "" : String(value)}
      min=${opts.min ?? nothing}
      step=${opts.step ?? "any"}
      @change=${(e: Event) => {
        const raw = (e.target as HTMLInputElement).value;
        onChange(raw === "" ? undefined : Number(raw));
      }}
    />
  </label>
`;

export const textArea = (
  label: string,
  value: string | undefined,
  onChange: Change<string>,
): TemplateResult => html`
  <label class="field grow">
    ${label}
    <textarea
      .value=${value ?? ""}
      @change=${(e: Event) => onChange((e.target as HTMLTextAreaElement).value)}
    ></textarea>
  </label>
`;

export const selectField = <T extends string>(
  label: string,
  value: T | undefined,
  options: readonly (readonly [T, string])[],
  onChange: Change<T>,
): TemplateResult => html`
  <label class="field">
    ${label}
    <select @change=${(e: Event) => onChange((e.target as HTMLSelectElement).value as T)}>
      ${options.map(
        ([key, text]) =>
          html`<option value=${key} ?selected=${key === value}>${text}</option>`,
      )}
    </select>
  </label>
`;

export const checkField = (
  label: string,
  value: boolean | undefined,
  onChange: Change<boolean>,
): TemplateResult => html`
  <label class="check">
    <input
      type="checkbox"
      .checked=${value ?? false}
      @change=${(e: Event) => onChange((e.target as HTMLInputElement).checked)}
    />
    ${label}
  </label>
`;

/** Checkbox list for choosing several items (devices, users, screens...). */
export const multiCheck = (
  label: string,
  selected: string[],
  options: readonly (readonly [string, string])[],
  onChange: Change<string[]>,
): TemplateResult => html`
  <div class="field">
    <span class="muted">${label}</span>
    <div class="row">
      ${options.length === 0
        ? html`<span class="hint">Nothing to choose yet.</span>`
        : options.map(([key, text]) =>
            checkField(text, selected.includes(key), (checked) =>
              onChange(
                checked ? [...selected, key] : selected.filter((k) => k !== key),
              ),
            ),
          )}
    </div>
  </div>
`;

/**
 * Entity picker: a text input suggesting the entity ids of the given domains.
 * It does not depend on Home Assistant internal elements, which are not a
 * stable API for custom panels.
 */
export const entityField = (
  hass: HomeAssistant,
  label: string,
  value: string | undefined,
  domains: string[],
  onChange: Change<string>,
): TemplateResult => {
  const listId = `entities-${domains.join("-") || "all"}`;
  const ids = Object.keys(hass.states)
    .filter((id) => domains.length === 0 || domains.includes(id.split(".")[0]))
    .sort();
  return html`
    <label class="field grow">
      ${label}
      <input
        list=${listId}
        .value=${value ?? ""}
        placeholder=${domains.length ? `${domains[0]}.…` : "domain.entity"}
        @change=${(e: Event) => onChange((e.target as HTMLInputElement).value.trim())}
      />
      <datalist id=${listId}>
        ${ids.map(
          (id) =>
            html`<option value=${id}>${hass.states[id].attributes.friendly_name ?? id}</option>`,
        )}
      </datalist>
    </label>
  `;
};

/** Small icon button used in list items. */
export const iconButton = (
  icon: string,
  title: string,
  onClick: () => void,
  opts: { disabled?: boolean } = {},
): TemplateResult => html`
  <button class="icon" title=${title} ?disabled=${opts.disabled} @click=${onClick}>
    <ha-icon icon=${icon}></ha-icon>
  </button>
`;

/** A select that runs `onPick` with the chosen kind, then resets itself. */
export const addMenu = <K extends string>(
  label: string,
  kinds: readonly (readonly [K, string])[],
  onPick: (kind: K) => void,
): TemplateResult => html`
  <select
    class="add"
    @change=${(e: Event) => {
      const select = e.target as HTMLSelectElement;
      const kind = select.value as K;
      select.value = "";
      if (kind) onPick(kind);
    }}
  >
    <option value="">+ ${label}…</option>
    ${kinds.map(([key, text]) => html`<option value=${key}>${text}</option>`)}
  </select>
`;
