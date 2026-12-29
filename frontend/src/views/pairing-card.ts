// Pairing of a new phone, the only way a phone can join: the user it will act
// as, then a QR the app scans (or its link, opened on the phone itself). The
// QR holds the external address (or the local one, for phones that reach Home
// Assistant only at home or through a VPN) and a one-time code valid 10 minutes.

import { LitElement, css, html, nothing } from "lit";
import { api } from "../api";
import { form, selector } from "../components/form";
import { sharedStyles } from "../styles";
import type { Device, HaUser, HomeAssistant } from "../types";

interface Pairing {
  url: string;
  code: string;
  link: string;
  expires_at: number;
}

export class CbPairingCard extends LitElement {
  static override properties = {
    hass: { attribute: false },
    users: { attribute: false },
    devices: { attribute: false },
    pairings: { attribute: false },
    _open: { state: true },
    _userId: { state: true },
    _internal: { state: true },
    _copied: { state: true },
    _pairing: { state: true },
    _error: { state: true },
    _busy: { state: true },
    _now: { state: true },
  };

  declare hass: HomeAssistant;
  declare users: HaUser[];
  declare devices: Device[];
  /** Device paired with each recently used code. */
  declare pairings: Record<string, string>;
  declare _open: boolean;
  declare _userId: string | undefined;
  declare _internal: boolean;
  declare _copied: boolean;
  declare _pairing: Pairing | undefined;
  declare _error: string | undefined;
  declare _busy: boolean;
  declare _now: number;
  private _timer?: ReturnType<typeof setInterval>;

  constructor() {
    super();
    this._open = false;
    this._internal = false;
    this._copied = false;
    this._busy = false;
    this._now = Date.now();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    clearInterval(this._timer);
  }

  private _start(): void {
    this._open = true;
    // No user preselected: the admin chooses on purpose who the phone acts as.
    this._userId = undefined;
    this._pairing = undefined;
    this._error = undefined;
  }

  private _close(): void {
    this._open = false;
    this._pairing = undefined;
    clearInterval(this._timer);
  }

  private async _create(): Promise<void> {
    if (!this._userId) return;
    this._busy = true;
    this._error = undefined;
    this._copied = false;
    try {
      this._pairing = await api.createPairing(this.hass, this._userId, this._internal);
      this._now = Date.now();
      clearInterval(this._timer);
      this._timer = setInterval(() => (this._now = Date.now()), 1000);
    } catch (err) {
      this._error = (err as { message?: string }).message ?? String(err);
    } finally {
      this._busy = false;
    }
  }

  private async _copy(link: string): Promise<void> {
    await navigator.clipboard.writeText(link);
    this._copied = true;
  }

  private _renderPaired(device: Device) {
    return html`
      <p class="paired" role="status"><ha-icon icon="mdi:check-circle"></ha-icon>${device.name} paired</p>
      <div class="row">
        <button @click=${this._start}>Pair another phone</button>
        <button class="primary" @click=${this._close}>Done</button>
      </div>
    `;
  }

  private _renderQr(pairing: Pairing) {
    const paired = this.devices.find((device) => device.id === this.pairings[pairing.code]);
    if (paired) return this._renderPaired(paired);
    const left = Math.max(0, Math.round(pairing.expires_at - this._now / 1000));
    if (!left) {
      return html`<p class="muted" role="status">The code has expired.</p>
        <div class="row"><button class="primary" @click=${this._create}>New code</button></div>`;
    }
    return html`
      <div class="qr">${selector(this.hass, { qr_code: { data: pairing.link, scale: 6, error_correction_level: "medium" } }, undefined, () => undefined)}</div>
      <p class="muted">
        Open CallTrigger on the phone and choose "Scan the QR code". The code works once, for
        ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")} more. Home Assistant address:
        ${pairing.url}
      </p>
      <p class="muted">On the phone to pair, open the link instead.</p>
      <div class="row">
        <a class="link-button" href=${pairing.link}><ha-icon icon="mdi:open-in-app"></ha-icon>Open in the app</a>
        <button @click=${() => this._copy(pairing.link)}>
          <ha-icon icon="mdi:content-copy"></ha-icon>${this._copied ? "Copied" : "Copy link"}
        </button>
      </div>
      <div class="row"><button @click=${this._create}>New code</button><button @click=${this._close}>Done</button></div>
    `;
  }

  protected override render() {
    if (!this._open) {
      return html`<div class="row"><button class="primary" @click=${this._start}><ha-icon icon="mdi:qrcode"></ha-icon>Pair a new phone</button></div>`;
    }
    const options = this.users.map((user) => ({ value: user.id, label: user.name }));
    return html`
      <div class="card stack">
        <h3>Pair a new phone</h3>
        ${this._pairing
          ? this._renderQr(this._pairing)
          : html`
              ${form(
                this.hass,
                [
                  { name: "user_id", required: true, selector: { select: { mode: "dropdown", options } } },
                  { name: "internal", selector: { boolean: {} } },
                ],
                { user_id: this._userId, internal: this._internal },
                { user_id: "The phone acts as", internal: "Use the local address" },
                (v) => {
                  this._userId = v.user_id;
                  this._internal = v.internal ?? false;
                },
                {
                  user_id: "The buttons of the calls run with the permissions of this user.",
                  internal: "For phones that reach Home Assistant only at home or through a VPN.",
                },
              )}
              ${this._error ? html`<div class="error" role="alert">${this._error}</div>` : nothing}
              <div class="row">
                <button @click=${this._close}>Cancel</button>
                <button class="primary" ?disabled=${!this._userId || this._busy} @click=${this._create}>Show the QR code</button>
              </div>
            `}
      </div>
    `;
  }

  static override styles = [
    sharedStyles,
    css`
      h3 {
        margin: 0;
        font-weight: 500;
      }
      .qr {
        display: flex;
        justify-content: center;
        padding: 8px;
        background: #fff;
        border-radius: 12px;
        align-self: center;
      }
      .paired {
        display: flex;
        align-items: center;
        gap: 8px;
        margin: 0;
        font-weight: 500;
      }
      .paired ha-icon {
        color: var(--success-color, #43a047);
      }
      .error {
        color: var(--error-color);
      }
      .link-button {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 7px 14px;
        border: 1px solid var(--primary-color);
        border-radius: 18px;
        background: var(--primary-color);
        color: var(--text-primary-color, #fff);
        text-decoration: none;
        font: inherit;
        font-size: 13px;
        font-weight: 500;
      }
    `,
  ];
}

customElements.define("cb-pairing-card", CbPairingCard);
