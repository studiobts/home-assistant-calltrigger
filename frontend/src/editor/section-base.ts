// Base class of the editor sections. A section never mutates the definition:
// it sends an updated copy to the editor with `patch()`.

import { LitElement } from "lit";
import { sharedStyles } from "../styles";
import type { CallDefinition, Device, HaUser, HomeAssistant } from "../types";

export class SectionBase extends LitElement {
  static override properties = {
    hass: { attribute: false },
    definition: { attribute: false },
    devices: { attribute: false },
    users: { attribute: false },
    isNew: { type: Boolean },
  };

  declare hass: HomeAssistant;
  declare definition: CallDefinition;
  declare devices: Device[];
  declare users: HaUser[];
  declare isNew: boolean;

  protected patch(changes: Partial<CallDefinition>): void {
    this.dispatchEvent(
      new CustomEvent<CallDefinition>("cb-definition-changed", {
        detail: { ...this.definition, ...changes },
        bubbles: true,
        composed: true,
      }),
    );
  }

  /** Choices for the device pickers. */
  protected get deviceOptions(): [string, string][] {
    return this.devices.filter((d) => !d.revoked).map((d) => [d.id, d.name]);
  }

  /** Choices for the user pickers. */
  protected get userOptions(): [string, string][] {
    return this.users.map((u) => [u.id, u.name]);
  }

  static override styles = [sharedStyles];
}
