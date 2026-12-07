// Phone of the preview: the paired phones, the favourites, and "Others..."
// with every model of the catalog, searchable and filterable; a star makes
// a model a favourite (saved in Home Assistant for every admin).

import { LitElement, css, html, nothing } from "lit";
import type { Device, HomeAssistant } from "../types";
import catalogJson from "./devices/catalog.json";
import { searchModels, selectorEntries, type Catalog, type ModelFilter, type PhoneModel } from "./devices/devices.ts";

export const CATALOG = catalogJson as Catalog;

const OTHERS = "others";

let favoritesCache: Promise<string[]> | undefined;
const loadFavorites = (hass: HomeAssistant): Promise<string[]> =>
  (favoritesCache ??= hass.callWS<string[]>({ type: "calltrigger/designer/favorites/get" }));

/** The model of a selector value (`device:<id>` or `model:<id>`). */
export const resolvePhone = (value: string, devices: Device[], favorites: string[]): PhoneModel => {
  const entry = selectorEntries(CATALOG, devices, favorites).find((e) => e.value === value);
  if (entry) return entry.model;
  const id = value.startsWith("model:") ? value.slice(6) : "";
  return CATALOG.models.find((m) => m.id === id) ?? CATALOG.models[0];
};

/** Default phone: the first paired phone, else the first model of the catalog. */
export const defaultPhone = (devices: Device[]): string =>
  selectorEntries(CATALOG, devices, [])[0]?.value ?? `model:${CATALOG.models[0].id}`;

const SIZES: readonly (readonly [string, string, ModelFilter])[] = [
  ["", "Any size", {}],
  ["small", 'Up to 5.5"', { maxInches: 5.5 }],
  ["medium", '5.5" to 6.5"', { minInches: 5.5, maxInches: 6.5 }],
  ["large", 'Over 6.5"', { minInches: 6.5 }],
];

export class CbPhonePicker extends LitElement {
  static override properties = {
    hass: { attribute: false },
    devices: { attribute: false },
    value: {},
    _favorites: { state: true },
    _open: { state: true },
    _filter: { state: true },
    _size: { state: true },
  };

  declare hass: HomeAssistant;
  declare devices: Device[];
  declare value: string;
  declare _favorites: string[];
  declare _open: boolean;
  declare _filter: ModelFilter;
  declare _size: string;

  constructor() {
    super();
    this._favorites = [];
    this._open = false;
    this._filter = {};
    this._size = "";
  }

  override connectedCallback(): void {
    super.connectedCallback();
    if (this.hass) void loadFavorites(this.hass).then((f) => (this._favorites = f));
  }

  protected override firstUpdated(): void {
    void loadFavorites(this.hass).then((f) => (this._favorites = f));
  }

  private _choose(value: string): void {
    this.dispatchEvent(
      new CustomEvent("cb-phone-change", {
        detail: { value, model: resolvePhone(value, this.devices, this._favorites) },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private _onSelect(e: Event): void {
    const select = e.target as HTMLSelectElement;
    if (select.value === OTHERS) {
      select.value = this.value;
      this._open = true;
      return;
    }
    this._choose(select.value);
  }

  private async _star(model: PhoneModel): Promise<void> {
    const favorites = this._favorites.includes(model.id)
      ? this._favorites.filter((id) => id !== model.id)
      : [...this._favorites, model.id];
    this._favorites = favorites;
    favoritesCache = this.hass.callWS<string[]>({ type: "calltrigger/designer/favorites/save", favorites });
    this._favorites = await favoritesCache;
  }

  private _close(): void {
    this._open = false;
  }

  protected override render() {
    const entries = selectorEntries(CATALOG, this.devices ?? [], this._favorites);
    const current = entries.some((e) => e.value === this.value)
      ? undefined
      : resolvePhone(this.value, this.devices ?? [], this._favorites);
    return html`
      <label class="picker">
        <span class="sr">Phone</span>
        <select .value=${this.value} @change=${this._onSelect}>
          ${entries.map((e) => html`<option value=${e.value} ?selected=${e.value === this.value}>${e.label}</option>`)}
          ${current ? html`<option value=${this.value} selected>${current.name}</option>` : nothing}
          <option value=${OTHERS}>Others…</option>
        </select>
      </label>
      ${this._open ? this._renderDialog() : nothing}
    `;
  }

  private _renderDialog() {
    const filter = { ...this._filter, ...SIZES.find(([v]) => v === this._size)![2] };
    const models = searchModels(CATALOG, filter);
    const manufacturers = [...new Set(CATALOG.models.map((m) => m.manufacturer))].sort();
    const set = (key: keyof ModelFilter) => (e: Event) =>
      (this._filter = { ...this._filter, [key]: (e.target as HTMLInputElement).value || undefined });
    return html`
      <div class="backdrop" @click=${(e: Event) => e.target === e.currentTarget && this._close()}>
        <div
          class="dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby="title"
          @keydown=${(e: KeyboardEvent) => e.key === "Escape" && this._close()}
        >
          <div class="head">
            <h2 id="title">Phone models</h2>
            <button class="icon" aria-label="Close" @click=${this._close}><ha-icon icon="mdi:close"></ha-icon></button>
          </div>
          <div class="filters">
            <input type="search" placeholder="Search" aria-label="Search" autofocus .value=${this._filter.text ?? ""} @input=${set("text")} />
            <select aria-label="Manufacturer" @change=${set("manufacturer")}>
              <option value="">All manufacturers</option>
              ${manufacturers.map((m) => html`<option ?selected=${this._filter.manufacturer === m}>${m}</option>`)}
            </select>
            <select aria-label="Platform" @change=${set("platform")}>
              <option value="">Android and iOS</option>
              <option value="android" ?selected=${this._filter.platform === "android"}>Android</option>
              <option value="ios" ?selected=${this._filter.platform === "ios"}>iOS</option>
            </select>
            <select aria-label="Form" @change=${set("form")}>
              <option value="">Phones and tablets</option>
              <option value="phone" ?selected=${this._filter.form === "phone"}>Phones</option>
              <option value="tablet" ?selected=${this._filter.form === "tablet"}>Tablets</option>
            </select>
            <select aria-label="Screen size" @change=${(e: Event) => (this._size = (e.target as HTMLSelectElement).value)}>
              ${SIZES.map(([v, label]) => html`<option value=${v} ?selected=${this._size === v}>${label}</option>`)}
            </select>
          </div>
          <ul class="models">
            ${models.length
              ? models.map((m) => {
                  const starred = this._favorites.includes(m.id);
                  return html`<li>
                    <button
                      class="model"
                      @click=${() => {
                        this._choose(`model:${m.id}`);
                        this._close();
                      }}
                    >
                      <b>${m.manufacturer} ${m.name}</b>
                      <span>${m.screen.inches}" · ${m.screen.width_dp}×${m.screen.height_dp} dp · ${m.platform === "ios" ? "iOS" : "Android"}</span>
                    </button>
                    <button
                      class="icon"
                      aria-pressed=${starred ? "true" : "false"}
                      aria-label=${starred ? `Remove ${m.name} from favourites` : `Add ${m.name} to favourites`}
                      @click=${() => void this._star(m)}
                    >
                      <ha-icon icon=${starred ? "mdi:star" : "mdi:star-outline"}></ha-icon>
                    </button>
                  </li>`;
                })
              : html`<li class="none">No model matches. Clear the search or the filters.</li>`}
          </ul>
        </div>
      </div>
    `;
  }

  static override styles = css`
    select,
    input {
      font: inherit;
      font-size: 13px;
      padding: 6px 8px;
      border-radius: 8px;
      border: 1px solid var(--divider-color);
      background: var(--card-background-color);
      color: var(--primary-text-color);
      max-width: 220px;
    }
    .sr {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip: rect(0 0 0 0);
    }
    .backdrop {
      position: fixed;
      inset: 0;
      z-index: 10;
      background: rgba(0, 0, 0, 0.45);
      display: grid;
      place-items: center;
      padding: 16px;
    }
    .dialog {
      width: min(560px, 100%);
      max-height: min(640px, 100%);
      display: flex;
      flex-direction: column;
      gap: 12px;
      background: var(--card-background-color);
      color: var(--primary-text-color);
      border-radius: 16px;
      padding: 16px;
      box-shadow: 0 10px 40px rgba(0, 0, 0, 0.35);
    }
    .head {
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    h2 {
      margin: 0;
      font-size: 18px;
      font-weight: 500;
    }
    .filters {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .filters input {
      flex: 1 1 160px;
      max-width: none;
    }
    .models {
      list-style: none;
      margin: 0;
      padding: 0;
      overflow: auto;
    }
    .models li {
      display: flex;
      gap: 6px;
      align-items: center;
      border-bottom: 1px solid var(--divider-color);
    }
    .none {
      padding: 12px 4px;
      color: var(--secondary-text-color);
    }
    button {
      font: inherit;
      border: 0;
      background: none;
      color: inherit;
      cursor: pointer;
      border-radius: 8px;
    }
    button:focus-visible {
      outline: 2px solid var(--primary-color);
    }
    .model {
      flex: 1;
      text-align: left;
      padding: 10px 6px;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .model span {
      font-size: 13px;
      color: var(--secondary-text-color);
    }
    .model:hover {
      background: var(--secondary-background-color);
    }
    .icon {
      width: 40px;
      height: 40px;
      display: grid;
      place-items: center;
    }
    .icon[aria-pressed="true"] {
      color: var(--warning-color, #ffa000);
    }
  `;
}

customElements.define("cb-phone-picker", CbPhonePicker);
