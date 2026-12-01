// Small UI helpers that are not form fields (form fields: components/form.ts).

import { html, type TemplateResult } from "lit";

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
