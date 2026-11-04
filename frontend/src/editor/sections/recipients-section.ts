// Who receives the call and how it rings.

import { html } from "lit";
import { checkField, multiCheck, numberField, textField } from "../../components/fields";
import type { Targets } from "../../types";
import { SectionBase } from "../section-base";

export class CbRecipientsSection extends SectionBase {
  private _targets(targets: Targets, onChange: (t: Targets) => void) {
    return html`
      ${multiCheck("Devices", targets.device_ids, this.deviceOptions, (device_ids) =>
        onChange({ ...targets, device_ids }),
      )}
      ${multiCheck("Users (all their devices)", targets.user_ids, this.userOptions, (user_ids) =>
        onChange({ ...targets, user_ids }),
      )}
    `;
  }

  protected override render() {
    const d = this.definition;
    const ring = d.ring;
    const escalation = ring.escalation;
    return html`
      <div class="stack">
        <h3>Recipients</h3>
        <p class="hint">With no device and no user selected, every paired device rings.</p>
        ${this._targets(d.targets, (targets) => this.patch({ targets }))}

        <h3>Ringing</h3>
        <div class="row">
          ${numberField("Timeout (s)", ring.timeout, (timeout) => this.patch({ ring: { ...ring, timeout } }), { min: 5 })}
          ${numberField("Cooldown (s)", ring.cooldown, (cooldown) => this.patch({ ring: { ...ring, cooldown } }), { min: 0 })}
          ${textField("Ringtone", ring.ringtone, (ringtone) => this.patch({ ring: { ...ring, ringtone: ringtone || undefined } }), { placeholder: "default" })}
        </div>
        <p class="hint">The cooldown ignores new triggers for a while after a call starts.</p>
        ${checkField("Keep ringing on the other devices after an answer (broadcast)", ring.broadcast, (broadcast) =>
          this.patch({ ring: { ...ring, broadcast } }),
        )}

        <h3>Escalation</h3>
        ${checkField("If nobody answers, call other recipients", !!escalation, (on) =>
          this.patch({
            ring: {
              ...ring,
              escalation: on ? { targets: { device_ids: [], user_ids: [] }, timeout: ring.timeout } : null,
            },
          }),
        )}
        ${escalation
          ? html`
              <div class="item">
                ${this._targets(escalation.targets, (targets) =>
                  this.patch({ ring: { ...ring, escalation: { ...escalation, targets } } }),
                )}
                <div class="row">
                  ${numberField("Escalation timeout (s)", escalation.timeout, (timeout) =>
                    this.patch({ ring: { ...ring, escalation: { ...escalation, timeout } } }),
                  )}
                </div>
              </div>
            `
          : ""}
      </div>
    `;
  }
}

customElements.define("cb-recipients-section", CbRecipientsSection);
