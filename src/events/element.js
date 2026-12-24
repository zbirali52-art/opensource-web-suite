/**
 * OpenEvents Custom Web Component (<open-events>)
 * Real-time event countdown, multi-tier ticketing selector,
 * RSVP attendee registration, calendar sync, and pass preview.
 */

import { OpenEventsCore } from './core.js';
import { generatePassHtml } from './pass.js';
import { formatCurrency } from '../store/coupon.js';

const TEMPLATE_STYLES = `
:host {
  --open-events-primary: #10b981;
  --open-events-primary-hover: #059669;
  --open-events-bg: #03050c;
  --open-events-surface: #0a0f26;
  --open-events-card: rgba(13, 19, 44, 0.75);
  --open-events-border: rgba(255, 255, 255, 0.1);
  --open-events-text: #f8fafc;
  --open-events-muted: #94a3b8;
  --open-events-radius: 16px;
  --open-events-danger: #ef4444;

  display: block;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
  color: var(--open-events-text);
  background-color: var(--open-events-bg);
  box-sizing: border-box;
}

:host([theme="light"]) {
  --open-events-primary: #059669;
  --open-events-primary-hover: #047857;
  --open-events-bg: #f8fafc;
  --open-events-surface: #ffffff;
  --open-events-card: #ffffff;
  --open-events-border: #e2e8f0;
  --open-events-text: #0f172a;
  --open-events-muted: #64748b;
}

:host([theme="obsidian"]) {
  --open-events-primary: #6366f1;
  --open-events-primary-hover: #4f46e5;
  --open-events-bg: #03050c;
  --open-events-surface: #070b16;
  --open-events-card: rgba(11, 16, 29, 0.8);
  --open-events-border: rgba(255, 255, 255, 0.08);
}

*, *::before, *::after {
  box-sizing: border-box;
}

.open-events-container {
  width: 100%;
  max-width: 900px;
  margin: 0 auto;
  padding: 32px 16px;
}

/* Event Hero Header */
.open-events-hero {
  text-align: center;
  margin-bottom: 32px;
}

.open-events-badge {
  display: inline-block;
  background: rgba(16, 185, 129, 0.15);
  border: 1px solid rgba(16, 185, 129, 0.3);
  color: var(--open-events-primary);
  font-size: 12px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  padding: 4px 12px;
  border-radius: 9999px;
  margin-bottom: 12px;
}

.open-events-title {
  font-size: 32px;
  font-weight: 800;
  letter-spacing: -0.03em;
  margin: 0 0 10px 0;
  line-height: 1.2;
}

.open-events-meta {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 16px;
  font-size: 14px;
  color: var(--open-events-muted);
}

.open-events-meta-item {
  display: flex;
  align-items: center;
  gap: 6px;
}

/* Countdown Grid */
.open-events-countdown {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
  max-width: 520px;
  margin: 0 auto 36px auto;
}

.open-events-timer-card {
  background: var(--open-events-card);
  border: 1px solid var(--open-events-border);
  border-radius: var(--open-events-radius);
  padding: 16px 10px;
  text-align: center;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.2);
}

.open-events-timer-num {
  font-size: 32px;
  font-weight: 800;
  line-height: 1;
  color: var(--open-events-primary);
  font-feature-settings: "tnum";
  font-variant-numeric: tabular-nums;
  margin-bottom: 4px;
}

.open-events-timer-label {
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--open-events-muted);
  font-weight: 600;
}

.open-events-live-banner {
  grid-column: 1 / -1;
  background: rgba(16, 185, 129, 0.2);
  border: 1px solid var(--open-events-primary);
  color: #34d399;
  padding: 14px;
  border-radius: 12px;
  font-size: 16px;
  font-weight: 700;
  text-align: center;
}

.open-events-expired-banner {
  grid-column: 1 / -1;
  background: rgba(239, 68, 68, 0.15);
  border: 1px solid var(--open-events-danger);
  color: #f87171;
  padding: 14px;
  border-radius: 12px;
  font-size: 16px;
  font-weight: 700;
  text-align: center;
}

/* Ticketing Section */
.open-events-section-title {
  font-size: 20px;
  font-weight: 700;
  margin: 0 0 16px 0;
  display: flex;
  align-items: center;
  gap: 8px;
}

.open-events-tiers-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-bottom: 24px;
}

.open-events-tier-card {
  background: var(--open-events-card);
  border: 1px solid var(--open-events-border);
  border-radius: 12px;
  padding: 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  transition: border-color 0.2s ease;
}

.open-events-tier-card:hover {
  border-color: rgba(255, 255, 255, 0.25);
}

.open-events-tier-card.selected {
  border-color: var(--open-events-primary);
  background: rgba(16, 185, 129, 0.05);
}

.open-events-tier-info {
  flex: 1;
}

.open-events-tier-name {
  font-size: 16px;
  font-weight: 700;
  margin: 0 0 4px 0;
  display: flex;
  align-items: center;
  gap: 8px;
}

.open-events-tier-desc {
  font-size: 13px;
  color: var(--open-events-muted);
  margin: 0;
}

.open-events-tier-meta {
  font-size: 11px;
  color: #34d399;
  margin-top: 4px;
}

.open-events-tier-meta.soldout {
  color: #f87171;
  font-weight: 600;
}

.open-events-tier-pricing {
  text-align: right;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
}

.open-events-tier-price {
  font-size: 18px;
  font-weight: 800;
}

.open-events-stepper {
  display: flex;
  align-items: center;
  gap: 6px;
  background: var(--open-events-surface);
  border: 1px solid var(--open-events-border);
  border-radius: 8px;
  padding: 2px 6px;
}

.open-events-stepper-btn {
  background: transparent;
  border: none;
  color: var(--open-events-text);
  font-size: 16px;
  font-weight: 700;
  cursor: pointer;
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.open-events-stepper-val {
  font-size: 14px;
  font-weight: 700;
  min-width: 20px;
  text-align: center;
}

/* RSVP Form */
.open-events-rsvp-box {
  background: var(--open-events-card);
  border: 1px solid var(--open-events-border);
  border-radius: var(--open-events-radius);
  padding: 24px;
  margin-bottom: 24px;
}

.open-events-form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
  margin-bottom: 16px;
}

@media (max-width: 600px) {
  .open-events-form-grid {
    grid-template-columns: 1fr;
  }
  .open-events-countdown {
    grid-template-columns: repeat(2, 1fr);
  }
}

.open-events-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.open-events-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--open-events-muted);
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.open-events-input {
  background: var(--open-events-surface);
  border: 1px solid var(--open-events-border);
  color: var(--open-events-text);
  padding: 10px 14px;
  border-radius: 10px;
  font-size: 14px;
  outline: none;
  transition: border-color 0.2s ease;
}

.open-events-input:focus {
  border-color: var(--open-events-primary);
}

.open-events-field-error {
  font-size: 12px;
  color: var(--open-events-danger);
}

.open-events-rsvp-summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-top: 1px solid var(--open-events-border);
  padding-top: 16px;
  margin-top: 16px;
  font-size: 16px;
  font-weight: 700;
}

.open-events-btn-submit {
  background: var(--open-events-primary);
  color: #020617;
  border: none;
  padding: 12px 24px;
  border-radius: 10px;
  font-size: 15px;
  font-weight: 800;
  cursor: pointer;
  transition: all 0.2s ease;
  display: flex;
  align-items: center;
  gap: 8px;
}

.open-events-btn-submit:hover {
  background: var(--open-events-primary-hover);
  transform: translateY(-1px);
}

/* Calendar Actions */
.open-events-cal-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  justify-content: center;
  margin-top: 20px;
}

.open-events-btn-secondary {
  background: var(--open-events-card);
  border: 1px solid var(--open-events-border);
  color: var(--open-events-text);
  padding: 9px 16px;
  border-radius: 10px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 6px;
  text-decoration: none;
  transition: border-color 0.2s ease;
}

.open-events-btn-secondary:hover {
  border-color: var(--open-events-primary);
}

/* Modal Overlay for Confirmation Pass */
.open-events-modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.8);
  backdrop-filter: blur(10px);
  z-index: 10000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.2s ease;
}

.open-events-modal-overlay.open {
  opacity: 1;
  pointer-events: auto;
}

.open-events-modal-content {
  position: relative;
  max-width: 520px;
  width: 100%;
  max-height: 90vh;
  overflow-y: auto;
}

.open-events-modal-close {
  position: absolute;
  top: 12px;
  right: 12px;
  background: #0f172a;
  color: #ffffff;
  border: none;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  font-weight: 700;
  cursor: pointer;
  z-index: 10;
}
`;

export class OpenEventsElement extends (typeof HTMLElement !== 'undefined' ? HTMLElement : Object) {
  static get observedAttributes() {
    return ['event-title', 'start-time', 'end-time', 'location', 'timezone', 'currency', 'event-data', 'theme', 'render-mode'];
  }

  constructor() {
    super();
    this.core = new OpenEventsCore({
      title: this.getAttribute('event-title') || 'Special Event',
      startDateTime: this.getAttribute('start-time') || null,
      endDateTime: this.getAttribute('end-time') || null,
      location: this.getAttribute('location') || 'Online / Virtual',
      timezone: this.getAttribute('timezone') || 'UTC',
      currency: this.getAttribute('currency') || 'USD',
    });

    this._activePass = null;
    this._formErrors = {};
    this._formData = { name: '', email: '', phone: '' };

    // Decide render mode
    this._useShadow = this.getAttribute('render-mode') !== 'light' && !this.hasAttribute('light-dom');
    if (this._useShadow && this.attachShadow) {
      this.root = this.attachShadow({ mode: 'open' });
    } else {
      this.root = this;
    }
  }

  connectedCallback() {
    this._readAttributes();
    this.render();
    this._startLiveTimer();
  }

  disconnectedCallback() {
    this.core.stopCountdown();
  }

  attributeChangedCallback(name, oldVal, newVal) {
    if (oldVal === newVal) return;
    if (name === 'event-title') {
      this.core.title = newVal;
    } else if (name === 'start-time') {
      this.core.startDateTime = new Date(newVal);
    } else if (name === 'end-time') {
      this.core.endDateTime = new Date(newVal);
    } else if (name === 'location') {
      this.core.location = newVal;
    } else if (name === 'currency') {
      this.core.currency = newVal.toUpperCase();
    } else if (name === 'event-data' && newVal) {
      try {
        const parsed = JSON.parse(newVal);
        this.core.setEventData(parsed);
      } catch {
        // invalid JSON
      }
    }
    this.render();
  }

  _readAttributes() {
    const dataAttr = this.getAttribute('event-data');
    if (dataAttr) {
      try {
        const parsed = JSON.parse(dataAttr);
        this.core.setEventData(parsed);
      } catch {
        // invalid JSON
      }
    }
  }

  _startLiveTimer() {
    this.core.startCountdown((countdown) => {
      this._updateTimerDisplay(countdown);
      this.dispatchEvent(new CustomEvent('open-events:countdown-tick', {
        bubbles: true,
        composed: true,
        detail: countdown,
      }));

      if (countdown.isExpired) {
        this.dispatchEvent(new CustomEvent('open-events:expired', {
          bubbles: true,
          composed: true,
          detail: { expiredAt: new Date().toISOString() },
        }));
      }
    });
  }

  _updateTimerDisplay(countdown) {
    const daysEl = this.root.querySelector('#timer-days');
    const hoursEl = this.root.querySelector('#timer-hours');
    const minsEl = this.root.querySelector('#timer-mins');
    const secsEl = this.root.querySelector('#timer-secs');

    if (daysEl) daysEl.textContent = countdown.days;
    if (hoursEl) hoursEl.textContent = String(countdown.hours).padStart(2, '0');
    if (minsEl) minsEl.textContent = String(countdown.minutes).padStart(2, '0');
    if (secsEl) secsEl.textContent = String(countdown.seconds).padStart(2, '0');
  }

  /* ==========================================================================
     Public API Methods
     ========================================================================== */

  setEventData(data) {
    this.core.setEventData(data);
    this.render();
  }

  selectTier(tierId, quantity) {
    const res = this.core.selectTier(tierId, quantity);
    this.dispatchEvent(new CustomEvent('open-events:tier-change', {
      bubbles: true,
      composed: true,
      detail: {
        tierId,
        quantity,
        selectedTiers: res.state.selectedTiers,
        totalCents: res.state.totalCents,
        totalCount: res.state.totalCount,
        state: res.state,
      },
    }));
    this.render();
    return res;
  }

  submitRsvp(formData) {
    const res = this.core.submitRsvp(formData);
    if (res.success) {
      this._activePass = res.pass;
      this._formErrors = {};
      this.dispatchEvent(new CustomEvent('open-events:rsvp-submit', {
        bubbles: true,
        composed: true,
        detail: {
          attendee: res.attendee,
          selectedTiers: res.selectedTiers,
          totalCents: res.totalCents,
          passId: res.pass.passId,
          pass: res.pass,
        },
      }));
      this.render();
    } else {
      this._formErrors = res.errors;
      this.render();
    }
    return res;
  }

  downloadIcs(filename) {
    return this.core.downloadIcs(filename);
  }

  getGoogleCalendarUrl() {
    return this.core.getGoogleCalendarUrl();
  }

  showPass(passData) {
    this._activePass = passData;
    this.render();
  }

  closePass() {
    this._activePass = null;
    this.render();
  }

  getCountdown() {
    return this.core.getCountdown();
  }

  /* ==========================================================================
     Rendering
     ========================================================================== */

  render() {
    const countdown = this.core.getCountdown();
    const ticketingState = this.core.getTicketingState();
    const googleCalUrl = this.core.getGoogleCalendarUrl();

    const formattedSchedule = this.core.startDateTime.toLocaleString(undefined, {
      dateStyle: 'full',
      timeStyle: 'short',
    });

    const countdownHtml = countdown.isLive
      ? `<div class="open-events-live-banner">🔴 Event is LIVE NOW!</div>`
      : countdown.isExpired
      ? `<div class="open-events-expired-banner">Event Concluded</div>`
      : `
        <div class="open-events-timer-card">
          <div class="open-events-timer-num" id="timer-days">${countdown.days}</div>
          <div class="open-events-timer-label">Days</div>
        </div>
        <div class="open-events-timer-card">
          <div class="open-events-timer-num" id="timer-hours">${String(countdown.hours).padStart(2, '0')}</div>
          <div class="open-events-timer-label">Hours</div>
        </div>
        <div class="open-events-timer-card">
          <div class="open-events-timer-num" id="timer-mins">${String(countdown.minutes).padStart(2, '0')}</div>
          <div class="open-events-timer-label">Minutes</div>
        </div>
        <div class="open-events-timer-card">
          <div class="open-events-timer-num" id="timer-secs">${String(countdown.seconds).padStart(2, '0')}</div>
          <div class="open-events-timer-label">Seconds</div>
        </div>
      `;

    const tiersHtml = ticketingState.tiers.length > 0
      ? ticketingState.tiers.map(t => {
          const selectedQty = this.core.selectedQuantities.get(t.id) || 0;
          return `
            <div class="open-events-tier-card ${selectedQty > 0 ? 'selected' : ''}" data-tier-id="${t.id}">
              <div class="open-events-tier-info">
                <div class="open-events-tier-name">
                  ${this._escape(t.name)}
                </div>
                ${t.description ? `<p class="open-events-tier-desc">${this._escape(t.description)}</p>` : ''}
                <div class="open-events-tier-meta ${t.isSoldOut ? 'soldout' : ''}">
                  ${t.isSoldOut ? 'Sold Out' : `${t.remaining} tickets remaining`}
                </div>
              </div>
              <div class="open-events-tier-pricing">
                <span class="open-events-tier-price">${t.priceFormatted}</span>
                <div class="open-events-stepper">
                  <button class="open-events-stepper-btn" data-stepper-tier="${t.id}" data-change="-1" ${selectedQty === 0 ? 'disabled' : ''}>-</button>
                  <span class="open-events-stepper-val">${selectedQty}</span>
                  <button class="open-events-stepper-btn" data-stepper-tier="${t.id}" data-change="1" ${t.isSoldOut || (t.maxPerOrder && selectedQty >= t.maxPerOrder) ? 'disabled' : ''}>+</button>
                </div>
              </div>
            </div>
          `;
        }).join('')
      : '';

    const passModalHtml = this._activePass
      ? `
        <div class="open-events-modal-overlay open">
          <div class="open-events-modal-content">
            <button class="open-events-modal-close" id="btn-close-pass">✕</button>
            ${generatePassHtml(this._activePass, this.core.currency)}
          </div>
        </div>
      `
      : '';

    const template = `
      ${this._useShadow ? `<style>${TEMPLATE_STYLES}</style>` : ''}
      <div class="open-events-container">
        <div class="open-events-hero">
          <span class="open-events-badge">Live Event</span>
          <h1 class="open-events-title">${this._escape(this.core.title)}</h1>
          <div class="open-events-meta">
            <div class="open-events-meta-item">
              <span>🗓️</span>
              <span>${this._escape(formattedSchedule)} (${this._escape(this.core.timezone)})</span>
            </div>
            <div class="open-events-meta-item">
              <span>📍</span>
              <span>${this._escape(this.core.location)}</span>
            </div>
          </div>
        </div>

        <div class="open-events-countdown">
          ${countdownHtml}
        </div>

        ${tiersHtml ? `
          <div class="open-events-section-title">
            <span>🎟️ Select Tickets</span>
          </div>
          <div class="open-events-tiers-list">
            ${tiersHtml}
          </div>
        ` : ''}

        <div class="open-events-rsvp-box">
          <div class="open-events-section-title" style="margin-top: 0;">
            <span>📝 Attendee Registration</span>
          </div>
          <form id="rsvp-form">
            <div class="open-events-form-grid">
              <div class="open-events-field">
                <label class="open-events-label">Full Name *</label>
                <input type="text" class="open-events-input" id="rsvp-name" placeholder="Jane Doe" value="${this._escape(this._formData.name)}">
                ${this._formErrors.name ? `<span class="open-events-field-error">${this._escape(this._formErrors.name)}</span>` : ''}
              </div>
              <div class="open-events-field">
                <label class="open-events-label">Email Address *</label>
                <input type="email" class="open-events-input" id="rsvp-email" placeholder="jane@example.com" value="${this._escape(this._formData.email)}">
                ${this._formErrors.email ? `<span class="open-events-field-error">${this._escape(this._formErrors.email)}</span>` : ''}
              </div>
              <div class="open-events-field" style="grid-column: 1 / -1;">
                <label class="open-events-label">Phone Number (optional)</label>
                <input type="tel" class="open-events-input" id="rsvp-phone" placeholder="+1 (555) 000-0000" value="${this._escape(this._formData.phone)}">
                ${this._formErrors.phone ? `<span class="open-events-field-error">${this._escape(this._formErrors.phone)}</span>` : ''}
              </div>
            </div>

            ${this._formErrors.tickets ? `
              <div class="open-events-field-error" style="margin-bottom: 12px; font-weight: 600;">
                ⚠️ ${this._escape(this._formErrors.tickets)}
              </div>
            ` : ''}

            <div class="open-events-rsvp-summary">
              <div>
                <span>Selected: <strong>${ticketingState.totalCount} tickets</strong></span>
                <span style="margin-left: 12px; color: var(--open-events-primary);">${ticketingState.totalFormatted}</span>
              </div>
              <button type="submit" class="open-events-btn-submit">
                <span>Confirm RSVP</span>
                <span>→</span>
              </button>
            </div>
          </form>
        </div>

        <div class="open-events-cal-actions">
          <a href="${googleCalUrl}" target="_blank" rel="noopener noreferrer" class="open-events-btn-secondary">
            <span>📅 Add to Google Calendar</span>
          </a>
          <button class="open-events-btn-secondary" id="btn-download-ics">
            <span>💾 Download .ics</span>
          </button>
        </div>

        ${passModalHtml}
      </div>
    `;

    this.root.innerHTML = template;
    this._bindEvents();
  }

  _bindEvents() {
    // Stepper buttons for tiers
    const steppers = this.root.querySelectorAll('[data-stepper-tier]');
    for (const btn of steppers) {
      btn.onclick = () => {
        const tierId = btn.dataset.stepperTier;
        const change = parseInt(btn.dataset.change, 10);
        const currentQty = this.core.selectedQuantities.get(tierId) || 0;
        this.selectTier(tierId, currentQty + change);
      };
    }

    // RSVP Form Submit
    const form = this.root.querySelector('#rsvp-form');
    if (form) {
      form.onsubmit = (e) => {
        e.preventDefault();
        const nameInput = this.root.querySelector('#rsvp-name');
        const emailInput = this.root.querySelector('#rsvp-email');
        const phoneInput = this.root.querySelector('#rsvp-phone');

        this._formData = {
          name: nameInput ? nameInput.value : '',
          email: emailInput ? emailInput.value : '',
          phone: phoneInput ? phoneInput.value : '',
        };

        this.submitRsvp(this._formData);
      };
    }

    // Download ICS
    const btnIcs = this.root.querySelector('#btn-download-ics');
    if (btnIcs) {
      btnIcs.onclick = () => {
        this.downloadIcs();
      };
    }

    // Close Pass Modal
    const btnClosePass = this.root.querySelector('#btn-close-pass');
    if (btnClosePass) {
      btnClosePass.onclick = () => {
        this.closePass();
      };
    }
  }

  _escape(str) {
    if (str == null) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
}

// Auto-register custom element if in browser environment
if (typeof window !== 'undefined' && typeof customElements !== 'undefined' && !customElements.get('open-events')) {
  customElements.define('open-events', OpenEventsElement);
}

export { OpenEventsElement as OpenEvents };
