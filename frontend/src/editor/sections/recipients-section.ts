// Step 3: who receives the call and how it rings.

import { html } from "lit";
import { form, options, type FormData } from "../../components/form";
import { AUDIO_PRO_NOTE, BROADCAST_PRO_NOTE, ESCALATION_PRO_NOTE, FEEDBACK_PRO_NOTE } from "../../plans";
import { afterRecipientsEdit, recipientsWarning, withoutLostDevices } from "../recipients.ts";
import { AUDIO_OUTPUTS } from "../../presets";
import type { CallDefinition } from "../../types";
import { SectionBase } from "../section-base";

const LABELS = {
  recipients: "Recipients",
  device_ids: "Devices",
  user_ids: "Users (all their devices)",
  timeout: "Ring timeout",
  cooldown: "Cooldown",
  audio_output: "Audio after the answer",
  broadcast: "Keep ringing on the other devices after an answer",
  escalation: "If nobody answers, call other recipients",
  escalation_device_ids: "Escalation devices",
  escalation_user_ids: "Escalation users",
  escalation_timeout: "Escalation ring timeout",
};

const HELPERS = {
  recipients: "Every paired device includes the phones paired later.",
  cooldown: "New triggers are ignored for this time after a call starts.",
  audio_output: `Speech and camera audio. Headphones and Bluetooth come first, and each phone can choose another output in the app. Older app versions use the loudspeaker. ${AUDIO_PRO_NOTE}`,
  broadcast: BROADCAST_PRO_NOTE,
  escalation: ESCALATION_PRO_NOTE,
};

/** Texts of a call with a single screen: phones confirm instead of answering. */
const SINGLE_LABELS = {
  ...LABELS,
  broadcast: "Keep ringing on the other devices after a confirmation",
  escalation: "If nobody confirms, call other recipients",
};

const SINGLE_HELPERS = {
  ...HELPERS,
  broadcast: `Every phone confirms or declines on its own; the call ends when all did, or at the ring timeout. ${FEEDBACK_PRO_NOTE}`,
};

export class CbRecipientsSection extends SectionBase {
  private _onChange(v: FormData): void {
    const ring = this.definition.ring;
    const edited: CallDefinition = {
      ...this.definition,
      targets: {
        all: v.recipients === undefined ? undefined : v.recipients === "all",
        device_ids: v.device_ids ?? [],
        user_ids: v.user_ids ?? [],
      },
      ring: {
        ...ring,
        timeout: v.timeout,
        cooldown: v.cooldown,
        broadcast: v.broadcast ?? false,
        escalation: v.escalation
          ? {
              targets: { all: false, device_ids: v.escalation_device_ids ?? [], user_ids: v.escalation_user_ids ?? [] },
              timeout: v.escalation_timeout ?? ring.timeout,
            }
          : null,
      },
      options: {
        ...this.definition.options,
        // Not in the form of a single screen call: its value stays.
        ...(v.audio_output ? { audio_output: v.audio_output } : {}),
      },
    };
    this.patch(afterRecipientsEdit(this.definition, edited, this.devices));
  }

  protected override render() {
    const { targets, ring } = this.definition;
    const single = !!this.definition.options.single_screen;
    const escalation = ring.escalation;
    const select = (choices: [string, string][]) => ({
      select: { multiple: true, mode: "list", options: choices.map(([value, label]) => ({ value, label })) },
    });
    const seconds = (min: number, max: number) => ({
      number: { min, max, step: 1, mode: "box", unit_of_measurement: "s" },
    });
    const schema = [
      {
        name: "recipients",
        required: true,
        selector: {
          select: {
            mode: "dropdown",
            options: [
              { value: "all", label: "Every paired device" },
              { value: "list", label: "Chosen devices and users" },
            ],
          },
        },
      },
      ...(targets.all !== false
        ? []
        : [
            { name: "device_ids", selector: select(this.deviceOptions) },
            { name: "user_ids", selector: select(this.userOptions) },
          ]),
      { name: "timeout", required: true, selector: seconds(5, 600) },
      { name: "cooldown", required: true, selector: seconds(0, 3600) },
      // With a single screen nothing plays: there is no answered call.
      ...(single
        ? []
        : [{ name: "audio_output", required: true, selector: { select: { mode: "dropdown", options: options(AUDIO_OUTPUTS) } } }]),
      { name: "broadcast", selector: { boolean: {} } },
      { name: "escalation", selector: { boolean: {} } },
      ...(escalation
        ? [
            { name: "escalation_device_ids", selector: select(this.deviceOptions) },
            { name: "escalation_user_ids", selector: select(this.userOptions) },
            { name: "escalation_timeout", required: true, selector: seconds(5, 600) },
          ]
        : []),
    ];
    const data = {
      recipients: targets.all === undefined ? undefined : targets.all ? "all" : "list",
      device_ids: targets.device_ids,
      user_ids: targets.user_ids,
      timeout: ring.timeout,
      cooldown: ring.cooldown,
      audio_output: this.definition.options.audio_output ?? "speaker",
      broadcast: ring.broadcast ?? false,
      escalation: !!escalation,
      escalation_device_ids: escalation?.targets.device_ids ?? [],
      escalation_user_ids: escalation?.targets.user_ids ?? [],
      escalation_timeout: escalation?.timeout,
    };
    const warning = recipientsWarning(this.definition, this.devices);
    const cleaned = withoutLostDevices(this.definition, this.devices);
    return html`
      ${warning && this.deviceOptions.length
        ? html`<p role="alert">
            ${warning}
            ${cleaned !== this.definition
              ? html`<button @click=${() => this.patch(cleaned)}>Remove the missing phones</button>`
              : ""}
          </p>`
        : ""}
      ${this.deviceOptions.length ? "" : html`<p class="hint">No phone paired yet: pair one from the Devices tab.</p>`}
      ${form(this.hass, schema, data, single ? SINGLE_LABELS : LABELS, (v) => this._onChange(v), single ? SINGLE_HELPERS : HELPERS)}
    `;
  }
}

customElements.define("cb-recipients-section", CbRecipientsSection);
