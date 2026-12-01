// Home Assistant native form elements (ha-form, ha-selector), so the panel
// looks and behaves like the rest of Home Assistant. They are loaded by
// Home Assistant itself; selectors load their editors on first use.

import { html, type TemplateResult } from "lit";
import type { HomeAssistant } from "../types";

/** One field of an ha-form: https://developers.home-assistant.io/docs/frontend/data/selectors */
export interface FieldSchema {
  name: string;
  selector: Record<string, unknown>;
  required?: boolean;
  disabled?: boolean;
}

export type FormData = Record<string, any>;

/** Options of a select selector. */
export const options = (entries: readonly (readonly [string, string])[]) =>
  entries.map(([value, label]) => ({ value, label }));

/**
 * A group of fields. `labels` maps field names to labels, `helpers` to the
 * text shown below the field. `onChange` receives all the values of the form.
 */
export const form = (
  hass: HomeAssistant,
  schema: FieldSchema[],
  data: FormData,
  labels: Record<string, string>,
  onChange: (data: FormData) => void,
  helpers: Record<string, string> = {},
): TemplateResult => html`
  <ha-form
    .hass=${hass}
    .schema=${schema}
    .data=${data}
    .computeLabel=${(field: FieldSchema) => labels[field.name] ?? field.name}
    .computeHelper=${(field: FieldSchema) => helpers[field.name]}
    @value-changed=${(e: CustomEvent<{ value: FormData }>) => {
      e.stopPropagation();
      onChange(e.detail.value);
    }}
  ></ha-form>
`;

/** A single selector, for values that are a whole editor (triggers, actions...). */
export const selector = <T,>(
  hass: HomeAssistant,
  selectorConfig: Record<string, unknown>,
  value: T,
  onChange: (value: T) => void,
  opts: { label?: string; helper?: string } = {},
): TemplateResult => html`
  <ha-selector
    .hass=${hass}
    .selector=${selectorConfig}
    .value=${value}
    .label=${opts.label}
    .helper=${opts.helper}
    @value-changed=${(e: CustomEvent<{ value: T }>) => {
      e.stopPropagation();
      onChange(e.detail.value);
    }}
  ></ha-selector>
`;
