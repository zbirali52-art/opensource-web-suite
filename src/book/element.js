/**
 * OpenBook Custom Web Component (<open-book>)
 * Drop-in, zero-dependency booking widget with Shadow/Light DOM,
 * CSS custom properties theming, and full interactive scheduling workflow.
 */

import { OpenBookCore, formatPrice } from './core.js';
import { downloadIcsFile } from './ics.js';
import { formatDate } from './timezone.js';

export class OpenBookElement extends (typeof HTMLElement !== 'undefined' ? HTMLElement : class {}) {
  static get observedAttributes() {
    return [
      'services',
      'selected-service',
      'selected-date',
      'selected-slot',
      'timezone',
      'start-hour',
      'end-hour',
      'slot-interval',
      'buffer',
      'currency',
      'whatsapp',
      'render-mode',
      'light-dom'
    ];
  }

  constructor() {
    super();
    this.core = new OpenBookCore();
    this._step = 1; // 1: Service, 2: Date & Slot, 3: Details, 4: Confirmed
    this._currentMonth = new Date().getMonth() + 1;
    this._currentYear = new Date().getFullYear();
    this._submittedData = null;

    const isLightDom = this.hasAttribute('light-dom') || this.getAttribute('render-mode') === 'light';
    this.root = isLightDom ? this : this.attachShadow({ mode: 'open' });
  }

  connectedCallback() {
    this._syncFromAttributes();
    this.render();
  }

  attributeChangedCallback(name, oldValue, newValue) {
    if (oldValue === newValue) return;
    this._syncAttribute(name, newValue);
    if (this.isConnected) {
      this.render();
    }
  }

  _syncFromAttributes() {
    for (const attr of OpenBookElement.observedAttributes) {
      if (this.hasAttribute(attr)) {
        this._syncAttribute(attr, this.getAttribute(attr));
      }
    }
  }

  _syncAttribute(name, value) {
    if (!value && value !== '0') return;

    switch (name) {
      case 'services':
        try {
          const parsed = typeof value === 'string' ? JSON.parse(value) : value;
          this.core.setServices(parsed);
        } catch (_) {}
        break;
      case 'selected-service':
        this.core.selectService(value);
        break;
      case 'selected-date':
        try {
          this.core.selectDate(value);
          const [y, m] = value.split('-').map(Number);
          this._currentYear = y;
          this._currentMonth = m;
        } catch (_) {}
        break;
      case 'selected-slot':
        this.core.selectSlot(value);
        break;
      case 'timezone':
        this.core.setTimezone(value);
        break;
      case 'start-hour':
        this.core.startHour = parseInt(value, 10);
        break;
      case 'end-hour':
        this.core.endHour = parseInt(value, 10);
        break;
      case 'slot-interval':
        this.core.slotInterval = parseInt(value, 10);
        break;
      case 'buffer':
        this.core.buffer = parseInt(value, 10);
        break;
      case 'currency':
        this.core.currency = value;
        break;
      case 'whatsapp':
        this.core.whatsapp = value;
        break;
    }
  }

  // --- Public Methods ---

  setServices(services) {
    this.core.setServices(services);
    this.render();
  }

  getServices() {
    return this.core.getServices();
  }

  selectService(serviceId) {
    if (this.core.selectService(serviceId)) {
      this.dispatchEvent(new CustomEvent('open-book:service-change', {
        bubbles: true,
        composed: true,
        detail: { service: this.core.getSelectedService() }
      }));
      this.render();
      return true;
    }
    return false;
  }

  selectDate(dateStr) {
    this.core.selectDate(dateStr);
    this.render();
  }

  selectSlot(timeStr) {
    this.core.selectSlot(timeStr);
    this.dispatchEvent(new CustomEvent('open-book:slot-change', {
      bubbles: true,
      composed: true,
      detail: {
        date: this.core.selectedDate,
        slot: timeStr,
        summary: this.core.getBookingSummary()
      }
    }));
    this.render();
  }

  getSlots(dateStr) {
    return this.core.getSlots(dateStr);
  }

  getBookingSummary() {
    return this.core.getBookingSummary();
  }

  generateGoogleCalendarUrl() {
    return this.core.generateGoogleCalendarUrl();
  }

  generateIcs() {
    return this.core.generateIcs();
  }

  downloadIcs(filename = 'appointment.ics') {
    const icsContent = this.generateIcs();
    if (!icsContent) return false;
    return downloadIcsFile(filename, icsContent);
  }

  generateWhatsAppUrl(phone) {
    return this.core.generateWhatsAppUrl(undefined, phone);
  }

  submitBooking(clientInfo) {
    if (clientInfo) {
      this.core.setClientInfo(clientInfo);
    }
    const summary = this.core.getBookingSummary();
    if (!summary) return false;

    this._submittedData = summary;
    this._step = 4; // Move to confirmation step

    this.dispatchEvent(new CustomEvent('open-book:submit', {
      bubbles: true,
      composed: true,
      detail: summary
    }));

    this.render();
    return true;
  }

  reset() {
    this._step = 1;
    this._submittedData = null;
    this.core.selectedDate = null;
    this.core.selectedSlot = null;
    this.core.clientInfo = { name: '', email: '', phone: '', notes: '' };
    this.render();
  }

  // --- Rendering & Visual Layout ---

  _getStyles() {
    return `
      :host {
        display: block;
        box-sizing: border-box;
        font-family: var(--open-book-font, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif);
        color: var(--open-book-text, #f1f5f9);
        --primary: var(--open-book-primary, #6366f1);
        --primary-glow: var(--open-book-glow, rgba(99, 102, 241, 0.25));
        --surface: var(--open-book-surface, #0b1120);
        --surface-card: var(--open-book-card, rgba(30, 41, 59, 0.7));
        --border: var(--open-book-border, rgba(255, 255, 255, 0.1));
        --text-muted: var(--open-book-muted, #94a3b8);
        --radius: var(--open-book-radius, 1rem);
      }
      *, *::before, *::after { box-sizing: inherit; }
      .book-container {
        background: var(--surface);
        border: 1px solid var(--border);
        border-radius: var(--radius);
        padding: 1.5rem;
        max-width: 680px;
        margin: 0 auto;
        box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.5), 0 8px 10px -6px rgba(0, 0, 0, 0.5);
      }
      .book-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 1.5rem;
        border-bottom: 1px solid var(--border);
        padding-bottom: 1rem;
      }
      .book-title {
        font-size: 1.25rem;
        font-weight: 700;
        margin: 0;
        color: #fff;
      }
      .book-steps {
        display: flex;
        gap: 0.5rem;
      }
      .step-dot {
        width: 8px;
        height: 8px;
        border-radius: 9999px;
        background: var(--border);
        transition: background 0.2s;
      }
      .step-dot.active {
        background: var(--primary);
        box-shadow: 0 0 8px var(--primary-glow);
      }
      .service-list {
        display: grid;
        gap: 0.75rem;
      }
      .service-card {
        background: var(--surface-card);
        border: 1px solid var(--border);
        border-radius: 0.75rem;
        padding: 1rem;
        cursor: pointer;
        display: flex;
        justify-content: space-between;
        align-items: center;
        transition: all 0.2s;
      }
      .service-card:hover {
        border-color: var(--primary);
        transform: translateY(-1px);
      }
      .service-card.selected {
        border-color: var(--primary);
        background: rgba(99, 102, 241, 0.12);
        box-shadow: 0 0 12px var(--primary-glow);
      }
      .service-title { font-weight: 600; font-size: 1rem; margin-bottom: 0.25rem; color: #fff; }
      .service-desc { font-size: 0.85rem; color: var(--text-muted); }
      .service-meta { text-align: right; }
      .service-price { font-weight: 700; font-size: 1.1rem; color: #34d399; }
      .service-duration { font-size: 0.75rem; color: var(--text-muted); }

      /* Calendar & Slots */
      .cal-section {
        display: grid;
        grid-template-columns: 1fr;
        gap: 1.5rem;
      }
      @media (min-width: 600px) {
        .cal-section { grid-template-columns: 1.2fr 1fr; }
      }
      .cal-nav {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 1rem;
      }
      .cal-nav-btn {
        background: var(--surface-card);
        border: 1px solid var(--border);
        color: #fff;
        border-radius: 0.5rem;
        width: 32px;
        height: 32px;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .cal-grid {
        display: grid;
        grid-template-columns: repeat(7, 1fr);
        gap: 0.35rem;
        text-align: center;
      }
      .cal-header {
        font-size: 0.75rem;
        font-weight: 600;
        color: var(--text-muted);
        padding-bottom: 0.5rem;
      }
      .cal-day {
        aspect-ratio: 1;
        display: flex;
        align-items: center;
        justify-content: center;
        border-radius: 0.5rem;
        font-size: 0.85rem;
        cursor: pointer;
        border: 1px solid transparent;
        background: transparent;
        color: #fff;
      }
      .cal-day:hover:not(.disabled) {
        background: var(--surface-card);
        border-color: var(--border);
      }
      .cal-day.selected {
        background: var(--primary) !important;
        color: #fff;
        font-weight: 700;
        box-shadow: 0 0 10px var(--primary-glow);
      }
      .cal-day.disabled {
        opacity: 0.25;
        cursor: not-allowed;
      }

      /* Slots */
      .slot-list {
        max-height: 260px;
        overflow-y: auto;
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(110px, 1fr));
        gap: 0.5rem;
        padding-right: 0.25rem;
      }
      .slot-btn {
        background: var(--surface-card);
        border: 1px solid var(--border);
        color: #fff;
        padding: 0.5rem;
        border-radius: 0.5rem;
        font-size: 0.85rem;
        cursor: pointer;
        transition: all 0.15s;
        text-align: center;
      }
      .slot-btn:hover {
        border-color: var(--primary);
      }
      .slot-btn.selected {
        background: var(--primary);
        border-color: var(--primary);
        box-shadow: 0 0 8px var(--primary-glow);
        font-weight: 600;
      }

      /* Client Form */
      .form-group { margin-bottom: 1rem; }
      .form-label { display: block; font-size: 0.85rem; color: var(--text-muted); margin-bottom: 0.35rem; }
      .form-input {
        width: 100%;
        background: var(--surface-card);
        border: 1px solid var(--border);
        border-radius: 0.5rem;
        padding: 0.65rem 0.85rem;
        color: #fff;
        font-size: 0.9rem;
      }
      .form-input:focus {
        outline: none;
        border-color: var(--primary);
        box-shadow: 0 0 8px var(--primary-glow);
      }

      /* Actions */
      .btn-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-top: 1.5rem;
        border-top: 1px solid var(--border);
        padding-top: 1rem;
      }
      .btn {
        padding: 0.65rem 1.25rem;
        border-radius: 0.5rem;
        font-size: 0.9rem;
        font-weight: 600;
        cursor: pointer;
        border: none;
        transition: all 0.2s;
        text-decoration: none;
        display: inline-flex;
        align-items: center;
        gap: 0.5rem;
      }
      .btn-primary {
        background: var(--primary);
        color: #fff;
      }
      .btn-primary:hover { opacity: 0.9; transform: translateY(-1px); }
      .btn-secondary {
        background: var(--surface-card);
        border: 1px solid var(--border);
        color: #fff;
      }
      .btn-secondary:hover { background: rgba(255, 255, 255, 0.1); }
      .btn-success { background: #10b981; color: #fff; }

      /* Confirmation Screen */
      .confirmed-card {
        text-align: center;
        padding: 1.5rem 0;
      }
      .confirm-icon {
        width: 56px;
        height: 56px;
        border-radius: 9999px;
        background: rgba(16, 185, 129, 0.2);
        color: #10b981;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 1.75rem;
        margin: 0 auto 1rem;
      }
      .summary-box {
        background: var(--surface-card);
        border: 1px solid var(--border);
        border-radius: 0.75rem;
        padding: 1rem;
        margin: 1.5rem 0;
        text-align: left;
      }
      .summary-item {
        display: flex;
        justify-content: space-between;
        padding: 0.35rem 0;
        font-size: 0.9rem;
        border-bottom: 1px solid rgba(255, 255, 255, 0.05);
      }
      .summary-item:last-child { border-bottom: none; }
      .action-stack {
        display: flex;
        flex-direction: column;
        gap: 0.65rem;
      }
      @media (min-width: 500px) {
        .action-stack { flex-direction: row; justify-content: center; }
      }
    `;
  }

  render() {
    if (!this.root) return;

    let contentHtml = '';
    const step = this._step;

    if (step === 1) {
      contentHtml = this._renderStep1Services();
    } else if (step === 2) {
      contentHtml = this._renderStep2DateTime();
    } else if (step === 3) {
      contentHtml = this._renderStep3ClientInfo();
    } else if (step === 4) {
      contentHtml = this._renderStep4Confirmed();
    }

    const wrapper = `
      <style>${this._getStyles()}</style>
      <div class="book-container">
        <div class="book-header">
          <h3 class="book-title">${this._getHeaderTitle()}</h3>
          <div class="book-steps">
            <span class="step-dot ${step >= 1 ? 'active' : ''}"></span>
            <span class="step-dot ${step >= 2 ? 'active' : ''}"></span>
            <span class="step-dot ${step >= 3 ? 'active' : ''}"></span>
            <span class="step-dot ${step >= 4 ? 'active' : ''}"></span>
          </div>
        </div>
        ${contentHtml}
      </div>
    `;

    this.root.innerHTML = wrapper;
    this._attachEventListeners();
  }

  _getHeaderTitle() {
    switch (this._step) {
      case 1: return 'Select Service';
      case 2: return 'Select Date & Time';
      case 3: return 'Your Details';
      case 4: return 'Booking Confirmed';
      default: return 'Book Appointment';
    }
  }

  _renderStep1Services() {
    const services = this.core.getServices();
    const selectedId = this.core.selectedServiceId;

    if (services.length === 0) {
      return `<div style="text-align: center; color: var(--text-muted); padding: 2rem;">No services available.</div>`;
    }

    return `
      <div class="service-list">
        ${services.map(s => `
          <div class="service-card ${s.id === selectedId ? 'selected' : ''}" data-service-id="${s.id}">
            <div>
              <div class="service-title">${s.title}</div>
              <div class="service-desc">${s.description}</div>
            </div>
            <div class="service-meta">
              <div class="service-price">${formatPrice(s.price, s.currency)}</div>
              <div class="service-duration">${s.duration} mins</div>
            </div>
          </div>
        `).join('')}
      </div>
      <div class="btn-row">
        <div></div>
        <button class="btn btn-primary" id="btn-to-step-2">Continue &rarr;</button>
      </div>
    `;
  }

  _renderStep2DateTime() {
    const selectedService = this.core.getSelectedService();
    const dateStr = this.core.selectedDate;
    const selectedSlot = this.core.selectedSlot;

    const monthNames = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ];
    const monthLabel = `${monthNames[this._currentMonth - 1]} ${this._currentYear}`;

    const dates = this.core.getAvailableDatesInMonth(this._currentYear, this._currentMonth);
    const firstDayIndex = new Date(this._currentYear, this._currentMonth - 1, 1).getDay();

    const slots = dateStr ? this.core.getSlots(dateStr) : [];

    return `
      <div class="cal-section">
        <div>
          <div class="cal-nav">
            <button class="cal-nav-btn" id="btn-prev-month">&larr;</button>
            <strong style="color: #fff;">${monthLabel}</strong>
            <button class="cal-nav-btn" id="btn-next-month">&rarr;</button>
          </div>
          <div class="cal-grid">
            <span class="cal-header">Su</span>
            <span class="cal-header">Mo</span>
            <span class="cal-header">Tu</span>
            <span class="cal-header">We</span>
            <span class="cal-header">Th</span>
            <span class="cal-header">Fr</span>
            <span class="cal-header">Sa</span>
            ${Array.from({ length: firstDayIndex }).map(() => `<span></span>`).join('')}
            ${dates.map(d => `
              <button
                class="cal-day ${d.date === dateStr ? 'selected' : ''} ${!d.available ? 'disabled' : ''}"
                data-date="${d.date}"
                ${!d.available ? 'disabled' : ''}>
                ${d.day}
              </button>
            `).join('')}
          </div>
          <div style="margin-top: 0.75rem; font-size: 0.75rem; color: var(--text-muted); text-align: center;">
            Timezone: ${this.core.timezone}
          </div>
        </div>
        <div>
          <div style="font-weight: 600; margin-bottom: 0.75rem; font-size: 0.95rem; color: #fff;">
            ${dateStr ? `Slots for ${dateStr}` : 'Select a date'}
          </div>
          ${dateStr ? `
            ${slots.length > 0 ? `
              <div class="slot-list">
                ${slots.map(slot => `
                  <button class="slot-btn ${slot.time === selectedSlot ? 'selected' : ''}" data-slot="${slot.time}">
                    ${slot.time}
                  </button>
                `).join('')}
              </div>
            ` : `<div style="color: var(--text-muted); font-size: 0.85rem; padding: 1rem 0;">No slots available on this date.</div>`}
          ` : `<div style="color: var(--text-muted); font-size: 0.85rem; padding: 1rem 0;">Please choose a date from the calendar.</div>`}
        </div>
      </div>
      <div class="btn-row">
        <button class="btn btn-secondary" id="btn-back-to-1">&larr; Back</button>
        <button class="btn btn-primary" id="btn-to-step-3" ${!selectedSlot ? 'disabled' : ''}>
          Continue &rarr;
        </button>
      </div>
    `;
  }

  _renderStep3ClientInfo() {
    const summary = this.core.getBookingSummary();
    const info = this.core.clientInfo;

    return `
      ${summary ? `
        <div style="background: rgba(99, 102, 241, 0.1); border: 1px solid rgba(99, 102, 241, 0.3); border-radius: 0.5rem; padding: 0.75rem 1rem; margin-bottom: 1.25rem; font-size: 0.85rem;">
          📅 <strong>${summary.service.title}</strong> on <strong>${summary.date}</strong> at <strong>${summary.time}</strong> (${summary.formattedPrice})
        </div>
      ` : ''}
      <form id="client-form">
        <div class="form-group">
          <label class="form-label">Full Name *</label>
          <input type="text" class="form-input" id="client-name" required value="${info.name}" placeholder="e.g. John Doe">
        </div>
        <div class="form-group">
          <label class="form-label">Email Address *</label>
          <input type="email" class="form-input" id="client-email" required value="${info.email}" placeholder="john@example.com">
        </div>
        <div class="form-group">
          <label class="form-label">Phone Number (WhatsApp optional)</label>
          <input type="tel" class="form-input" id="client-phone" value="${info.phone}" placeholder="+1 234 567 8900">
        </div>
        <div class="form-group">
          <label class="form-label">Special Requests / Notes</label>
          <input type="text" class="form-input" id="client-notes" value="${info.notes}" placeholder="Any details for the appointment">
        </div>
        <div class="btn-row">
          <button type="button" class="btn btn-secondary" id="btn-back-to-2">&larr; Back</button>
          <button type="submit" class="btn btn-success" id="btn-submit-booking">Confirm Booking &check;</button>
        </div>
      </form>
    `;
  }

  _renderStep4Confirmed() {
    const data = this._submittedData || this.core.getBookingSummary();
    if (!data) return `<div>Booking confirmed.</div>`;

    const gcalUrl = this.core.generateGoogleCalendarUrl(data);
    const waUrl = this.core.generateWhatsAppUrl(data);

    return `
      <div class="confirmed-card">
        <div class="confirm-icon">&check;</div>
        <h4 style="margin: 0; font-size: 1.25rem; color: #fff;">Appointment Confirmed!</h4>
        <p style="color: var(--text-muted); font-size: 0.85rem; margin: 0.5rem 0 1.5rem;">
          Your appointment details are saved. Add to your calendar or connect on WhatsApp.
        </p>

        <div class="summary-box">
          <div class="summary-item">
            <span style="color: var(--text-muted);">Service</span>
            <strong>${data.service.title}</strong>
          </div>
          <div class="summary-item">
            <span style="color: var(--text-muted);">Date & Time</span>
            <strong>${data.formattedDate} at ${data.time}</strong>
          </div>
          <div class="summary-item">
            <span style="color: var(--text-muted);">Duration</span>
            <strong>${data.duration} mins</strong>
          </div>
          <div class="summary-item">
            <span style="color: var(--text-muted);">Price</span>
            <strong style="color: #34d399;">${data.formattedPrice}</strong>
          </div>
          <div class="summary-item">
            <span style="color: var(--text-muted);">Client</span>
            <strong>${data.client.name || 'Guest'} (${data.client.email || ''})</strong>
          </div>
        </div>

        <div class="action-stack">
          ${gcalUrl ? `
            <a href="${gcalUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-primary">
              📅 Google Calendar
            </a>
          ` : ''}
          <button class="btn btn-secondary" id="btn-download-ics">
            📥 Download .ics
          </button>
          ${waUrl ? `
            <a href="${waUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-success">
              💬 WhatsApp Confirmation
            </a>
          ` : ''}
        </div>

        <div style="margin-top: 1.5rem;">
          <button class="btn btn-secondary" id="btn-book-another" style="font-size: 0.8rem; padding: 0.4rem 0.8rem;">
            Book Another Appointment
          </button>
        </div>
      </div>
    `;
  }

  _attachEventListeners() {
    const root = this.root;

    // Step 1: Services
    root.querySelectorAll('.service-card').forEach(card => {
      card.addEventListener('click', () => {
        const id = card.getAttribute('data-service-id');
        this.selectService(id);
      });
    });

    const btnToStep2 = root.querySelector('#btn-to-step-2');
    if (btnToStep2) {
      btnToStep2.addEventListener('click', () => {
        this._step = 2;
        // Default to first available date if none selected
        if (!this.core.selectedDate) {
          const dates = this.core.getAvailableDatesInMonth(this._currentYear, this._currentMonth);
          const firstAvail = dates.find(d => d.available);
          if (firstAvail) {
            this.core.selectDate(firstAvail.date);
          }
        }
        this.render();
      });
    }

    // Step 2: Calendar & Slots
    const prevMonthBtn = root.querySelector('#btn-prev-month');
    if (prevMonthBtn) {
      prevMonthBtn.addEventListener('click', () => {
        this._currentMonth -= 1;
        if (this._currentMonth < 1) {
          this._currentMonth = 12;
          this._currentYear -= 1;
        }
        this.render();
      });
    }

    const nextMonthBtn = root.querySelector('#btn-next-month');
    if (nextMonthBtn) {
      nextMonthBtn.addEventListener('click', () => {
        this._currentMonth += 1;
        if (this._currentMonth > 12) {
          this._currentMonth = 1;
          this._currentYear += 1;
        }
        this.render();
      });
    }

    root.querySelectorAll('.cal-day:not(.disabled)').forEach(dayBtn => {
      dayBtn.addEventListener('click', () => {
        const dateStr = dayBtn.getAttribute('data-date');
        this.selectDate(dateStr);
      });
    });

    root.querySelectorAll('.slot-btn').forEach(slotBtn => {
      slotBtn.addEventListener('click', () => {
        const slot = slotBtn.getAttribute('data-slot');
        this.selectSlot(slot);
      });
    });

    const btnBackTo1 = root.querySelector('#btn-back-to-1');
    if (btnBackTo1) {
      btnBackTo1.addEventListener('click', () => {
        this._step = 1;
        this.render();
      });
    }

    const btnToStep3 = root.querySelector('#btn-to-step-3');
    if (btnToStep3) {
      btnToStep3.addEventListener('click', () => {
        if (this.core.selectedSlot) {
          this._step = 3;
          this.render();
        }
      });
    }

    // Step 3: Client Form
    const btnBackTo2 = root.querySelector('#btn-back-to-2');
    if (btnBackTo2) {
      btnBackTo2.addEventListener('click', () => {
        this._step = 2;
        this.render();
      });
    }

    const clientForm = root.querySelector('#client-form');
    if (clientForm) {
      clientForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = root.querySelector('#client-name')?.value || '';
        const email = root.querySelector('#client-email')?.value || '';
        const phone = root.querySelector('#client-phone')?.value || '';
        const notes = root.querySelector('#client-notes')?.value || '';

        this.submitBooking({ name, email, phone, notes });
      });
    }

    // Step 4: Confirmed
    const btnDownloadIcs = root.querySelector('#btn-download-ics');
    if (btnDownloadIcs) {
      btnDownloadIcs.addEventListener('click', () => {
        this.downloadIcs();
      });
    }

    const btnBookAnother = root.querySelector('#btn-book-another');
    if (btnBookAnother) {
      btnBookAnother.addEventListener('click', () => {
        this.reset();
      });
    }
  }
}

// Auto-registration
if (typeof customElements !== 'undefined' && !customElements.get('open-book')) {
  customElements.define('open-book', OpenBookElement);
}

export default OpenBookElement;
