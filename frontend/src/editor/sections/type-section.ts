// First step of a new call: a type picks a ready starting design.

import { css, html } from "lit";
import { CALL_TYPES, type CallType } from "../../presets";
import { sharedStyles } from "../../styles";
import { SectionBase } from "../section-base";

export class CbTypeSection extends SectionBase {
  static override properties = { ...SectionBase.properties, type: {} };

  declare type: CallType | undefined;

  private _pick(type: CallType): void {
    this.dispatchEvent(new CustomEvent("cb-type-picked", { detail: type, bubbles: true, composed: true }));
  }

  protected override render() {
    return html`
      <div class="stack">
        <p class="hint">The type gives a ready starting design; everything stays editable. Changing it replaces the design.</p>
        <div class="types" role="radiogroup" aria-label="Type of call">
          ${(Object.keys(CALL_TYPES) as CallType[]).map(
            (type) => html`
              <button class="type" role="radio" aria-checked=${this.type === type ? "true" : "false"} @click=${() => this._pick(type)}>
                <ha-icon icon=${CALL_TYPES[type].icon}></ha-icon>
                <span><b>${CALL_TYPES[type].label}</b><small>${CALL_TYPES[type].description}</small></span>
              </button>
            `,
          )}
        </div>
      </div>
    `;
  }

  static override styles = [
    sharedStyles,
    css`
      .types {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
        gap: 8px;
      }
      .type {
        justify-content: flex-start;
        align-items: flex-start;
        text-align: left;
        border-radius: 12px;
        padding: 12px;
      }
      .type ha-icon {
        color: var(--primary-color);
        flex: none;
      }
      .type span {
        display: flex;
        flex-direction: column;
        gap: 2px;
      }
      .type small {
        color: var(--secondary-text-color);
        font-weight: 400;
      }
      .type[aria-checked="true"] {
        border-color: var(--primary-color);
        background: rgba(var(--rgb-primary-color, 3, 169, 244), 0.1);
      }
    `,
  ];
}

customElements.define("cb-type-section", CbTypeSection);
