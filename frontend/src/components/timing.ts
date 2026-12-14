// Latency trace of a call (Settings > Diagnostics > Trace call latency):
// one bar per phone, split into the steps from the trigger to the call loaded.

import { css, html, nothing, type TemplateResult } from "lit";
import { formatMs, timingNotes, timingSteps } from "../timing";
import type { CallTiming } from "../types";

export const timingDetails = (timing: CallTiming, deviceName: (id: string) => string): TemplateResult => {
  const ids = Object.keys(timing.summary);
  if (ids.length === 0) return html`<div class="muted">No phone could receive the push.</div>`;
  return html`
    <div class="timing">
      ${ids.map((id) => {
        const summary = timing.summary[id];
        const steps = timingSteps(summary);
        const total = steps.reduce((sum, step) => sum + step.ms, 0);
        return html`
          <div class="phone">
            <div class="spread">
              <span>${deviceName(id)}</span>
              <span class="muted">ringing after <strong>${formatMs(summary.total_ms)}</strong></span>
            </div>
            ${total > 0
              ? html`<div class="bar" role="img" aria-label=${steps.map((s) => `${s.label} ${formatMs(s.ms)}`).join(", ")}>
                  ${steps.map(
                    (step) =>
                      html`<span
                        style="flex-grow: ${step.ms}; background: ${step.color}"
                        title="${step.label}: ${formatMs(step.ms)}"
                      ></span>`,
                  )}
                </div>`
              : nothing}
            <div class="legend">
              ${steps.map(
                (step) =>
                  html`<span><i style="background: ${step.color}"></i>${step.label} ${formatMs(step.ms)}</span>`,
              )}
            </div>
            <div class="hint">${timingNotes(summary, timing.devices[id]?.phone?.device).join(" · ")}</div>
          </div>
        `;
      })}
    </div>
  `;
};

export const timingStyles = css`
  .timing {
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 4px 0 4px 36px;
  }

  .phone {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .bar {
    display: flex;
    height: 10px;
    border-radius: 5px;
    overflow: hidden;
    background: var(--divider-color);
  }

  .bar span {
    min-width: 2px;
  }

  .legend {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 14px;
    font-size: 12px;
  }

  .legend i {
    display: inline-block;
    width: 8px;
    height: 8px;
    border-radius: 2px;
    margin-right: 5px;
  }
`;
