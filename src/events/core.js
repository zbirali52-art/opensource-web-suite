/**
 * OpenEvents Core (Headless)
 * Real-time monotonic UTC countdown timer without interval drift,
 * multi-tier ticket selection with remaining capacity limits,
 * RSVP intake validation, and calendar integration.
 * Zero external dependencies, 100% Node.js programmatic testability.
 */

import { generateGoogleCalendarUrl, generateIcsContent, downloadIcsFile } from './calendar.js';
import { createAttendeePass, generateSvgBarcode } from './pass.js';
import { formatCurrency, toCents } from '../store/coupon.js';

export class OpenEventsCore {
  constructor(options = {}) {
    this.title = options.title || 'Special Event';
    this.description = options.description || '';
    this.location = options.location || 'Online / Virtual';
    this.timezone = options.timezone || 'UTC';
    this.currency = (options.currency || 'USD').toUpperCase();
    this.organizer = options.organizer || null;
    this.url = options.url || '';

    // Date & Time handling
    this.startDateTime = options.startDateTime ? new Date(options.startDateTime) : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    this.endDateTime = options.endDateTime ? new Date(options.endDateTime) : new Date(this.startDateTime.getTime() + 3 * 60 * 60 * 1000);

    // Tiers
    this.tiers = [];
    this.selectedQuantities = new Map();
    if (Array.isArray(options.tiers)) {
      this.setTiers(options.tiers);
    }

    // Attendees / RSVP history
    this.attendees = [];

    // Active countdown timer reference
    this._timerId = null;
  }

  /* ==========================================================================
     Event Configuration & Data
     ========================================================================== */

  getEventData() {
    return {
      title: this.title,
      description: this.description,
      location: this.location,
      timezone: this.timezone,
      currency: this.currency,
      startDateTime: this.startDateTime,
      endDateTime: this.endDateTime,
      organizer: this.organizer,
      url: this.url,
      tiers: this.getTiers(),
    };
  }

  setEventData(data = {}) {
    if (data.title) this.title = data.title;
    if (data.description != null) this.description = data.description;
    if (data.location != null) this.location = data.location;
    if (data.timezone) this.timezone = data.timezone;
    if (data.currency) this.currency = data.currency.toUpperCase();
    if (data.startDateTime) this.startDateTime = new Date(data.startDateTime);
    if (data.endDateTime) this.endDateTime = new Date(data.endDateTime);
    if (data.organizer) this.organizer = data.organizer;
    if (data.url) this.url = data.url;
    if (Array.isArray(data.tiers)) this.setTiers(data.tiers);
  }

  /* ==========================================================================
     Monotonic Real-Time Countdown Math (No Interval Drift)
     ========================================================================== */

  /**
   * Computes the exact UTC time remaining or status against target timestamp.
   * Can accept an optional reference Date for deterministic testing.
   */
  getCountdown(referenceNow = null) {
    const now = referenceNow ? new Date(referenceNow) : new Date();
    const nowMs = now.getTime();
    const startMs = this.startDateTime.getTime();
    const endMs = this.endDateTime ? this.endDateTime.getTime() : startMs;

    const diffMs = startMs - nowMs;

    if (diffMs > 0) {
      // Event is in the future
      const totalSeconds = Math.floor(diffMs / 1000);
      const days = Math.floor(totalSeconds / 86400);
      const hours = Math.floor((totalSeconds % 86400) / 3600);
      const minutes = Math.floor((totalSeconds % 3600) / 60);
      const seconds = totalSeconds % 60;

      return {
        state: 'upcoming',
        isUpcoming: true,
        isLive: false,
        isExpired: false,
        diffMs,
        totalSeconds,
        days,
        hours,
        minutes,
        seconds,
        formatted: `${days}d ${String(hours).padStart(2, '0')}h ${String(minutes).padStart(2, '0')}m ${String(seconds).padStart(2, '0')}s`,
      };
    }

    // Now is past start time: check if still live or expired
    if (nowMs < endMs) {
      return {
        state: 'live',
        isUpcoming: false,
        isLive: true,
        isExpired: false,
        diffMs: 0,
        totalSeconds: 0,
        days: 0,
        hours: 0,
        minutes: 0,
        seconds: 0,
        formatted: 'Event Live Now',
      };
    }

    return {
      state: 'expired',
      isUpcoming: false,
      isLive: false,
      isExpired: true,
      diffMs: 0,
      totalSeconds: 0,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      formatted: 'Event Concluded',
    };
  }

  startCountdown(callback) {
    this.stopCountdown();

    const tick = () => {
      const countdown = this.getCountdown();
      if (typeof callback === 'function') {
        callback(countdown);
      }
    };

    // Immediate first tick
    tick();

    if (typeof setInterval !== 'undefined') {
      this._timerId = setInterval(tick, 1000);
    }

    return () => this.stopCountdown();
  }

  stopCountdown() {
    if (this._timerId != null && typeof clearInterval !== 'undefined') {
      clearInterval(this._timerId);
      this._timerId = null;
    }
  }

  /* ==========================================================================
     Multi-Tier Ticket Selection & Capacity Constraints
     ========================================================================== */

  setTiers(rawTiers) {
    if (!Array.isArray(rawTiers)) {
      this.tiers = [];
      this.selectedQuantities.clear();
      return;
    }

    this.tiers = rawTiers.map((t, idx) => this.normalizeTier(t, idx));
    this.selectedQuantities.clear();
  }

  normalizeTier(t, fallbackIndex = 0) {
    const id = String(t.id != null ? t.id : `tier-${fallbackIndex}`);
    const name = String(t.name || `Ticket Tier ${fallbackIndex + 1}`);
    const description = String(t.description || '');

    let priceCents = 0;
    if (t.priceCents != null) {
      priceCents = Math.round(Number(t.priceCents));
    } else if (t.price != null) {
      priceCents = String(t.price).includes('.') ? Math.round(Number(t.price) * 100) : (Number(t.price) < 100 ? Math.round(Number(t.price) * 100) : Math.round(Number(t.price)));
    }
    priceCents = Math.max(0, priceCents);

    const capacity = t.capacity != null ? Math.max(0, Math.round(Number(t.capacity))) : Infinity;
    const soldCount = t.soldCount != null ? Math.max(0, Math.round(Number(t.soldCount))) : 0;
    const remaining = Math.max(0, capacity - soldCount);
    const maxPerOrder = t.maxPerOrder != null ? Math.min(Number(t.maxPerOrder), remaining) : Math.min(10, remaining);

    return {
      id,
      name,
      description,
      priceCents,
      priceFormatted: priceCents > 0 ? formatCurrency(priceCents, this.currency) : 'Free',
      capacity,
      soldCount,
      remaining,
      maxPerOrder: Math.max(0, maxPerOrder),
      isSoldOut: remaining <= 0,
    };
  }

  getTiers() {
    return this.tiers.map(t => ({
      ...t,
      remaining: Math.max(0, t.capacity - t.soldCount),
      isSoldOut: (t.capacity - t.soldCount) <= 0,
    }));
  }

  getTier(tierId) {
    const target = String(tierId);
    return this.tiers.find(t => t.id === target) || null;
  }

  selectTier(tierId, quantity) {
    const tier = this.getTier(tierId);
    if (!tier) {
      return { success: false, reason: 'Ticket tier not found.', state: this.getTicketingState() };
    }

    const qty = Math.max(0, Math.round(Number(quantity) || 0));

    if (qty > 0 && tier.isSoldOut) {
      return { success: false, reason: `"${tier.name}" is sold out.`, state: this.getTicketingState() };
    }

    const remaining = Math.max(0, tier.capacity - tier.soldCount);
    if (qty > remaining) {
      return {
        success: false,
        reason: `Cannot select ${qty}. Only ${remaining} tickets left for "${tier.name}".`,
        state: this.getTicketingState(),
      };
    }

    if (tier.maxPerOrder != null && qty > tier.maxPerOrder) {
      return {
        success: false,
        reason: `Maximum ${tier.maxPerOrder} tickets allowed per order for "${tier.name}".`,
        state: this.getTicketingState(),
      };
    }

    if (qty === 0) {
      this.selectedQuantities.delete(tier.id);
    } else {
      this.selectedQuantities.set(tier.id, qty);
    }

    return { success: true, state: this.getTicketingState() };
  }

  getSelectedTiersBreakdown() {
    const list = [];
    for (const [tierId, qty] of this.selectedQuantities.entries()) {
      const tier = this.getTier(tierId);
      if (tier && qty > 0) {
        list.push({
          id: tier.id,
          name: tier.name,
          quantity: qty,
          priceCents: tier.priceCents,
          totalCents: tier.priceCents * qty,
        });
      }
    }
    return list;
  }

  getTotalTicketCount() {
    let count = 0;
    for (const qty of this.selectedQuantities.values()) {
      count += qty;
    }
    return count;
  }

  getTotalCents() {
    let total = 0;
    for (const [tierId, qty] of this.selectedQuantities.entries()) {
      const tier = this.getTier(tierId);
      if (tier) {
        total += tier.priceCents * qty;
      }
    }
    return total;
  }

  getTicketingState() {
    const selected = this.getSelectedTiersBreakdown();
    const totalCount = this.getTotalTicketCount();
    const totalCents = this.getTotalCents();

    return {
      tiers: this.getTiers(),
      selectedTiers: selected,
      totalCount,
      totalCents,
      totalFormatted: totalCents > 0 ? formatCurrency(totalCents, this.currency) : 'Free ($0.00)',
      currency: this.currency,
    };
  }

  /* ==========================================================================
     RSVP Intake Form & Registration Payload
     ========================================================================== */

  validateRsvp(formData = {}) {
    const errors = {};

    // Name validation
    const name = String(formData.name || '').trim();
    if (!name) {
      errors.name = 'Full name is required.';
    } else if (name.length < 2) {
      errors.name = 'Name must be at least 2 characters.';
    }

    // Email validation
    const email = String(formData.email || '').trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email) {
      errors.email = 'Email address is required.';
    } else if (!emailRegex.test(email)) {
      errors.email = 'Please enter a valid email address.';
    }

    // Phone validation (optional, but if provided must contain digits)
    if (formData.phone) {
      const digits = String(formData.phone).replace(/[^0-9]/g, '');
      if (digits.length < 7) {
        errors.phone = 'Please enter a valid phone number.';
      }
    }

    // Tickets selection check
    if (this.tiers.length > 0 && this.getTotalTicketCount() === 0) {
      errors.tickets = 'Please select at least 1 ticket to register.';
    }

    return {
      valid: Object.keys(errors).length === 0,
      errors,
    };
  }

  submitRsvp(formData = {}) {
    const validation = this.validateRsvp(formData);
    if (!validation.valid) {
      return {
        success: false,
        errors: validation.errors,
      };
    }

    // If valid, deduct ticket capacity
    for (const [tierId, qty] of this.selectedQuantities.entries()) {
      const tier = this.getTier(tierId);
      if (tier) {
        tier.soldCount += qty;
        tier.remaining = Math.max(0, tier.capacity - tier.soldCount);
        tier.isSoldOut = tier.remaining <= 0;
      }
    }

    const selectedTiers = this.getSelectedTiersBreakdown();
    const pass = createAttendeePass(this.getEventData(), formData, selectedTiers);

    const attendeeRecord = {
      id: pass.passId,
      attendee: formData,
      selectedTiers,
      totalCents: this.getTotalCents(),
      registeredAt: pass.issuedAt,
    };

    this.attendees.push(attendeeRecord);

    return {
      success: true,
      attendee: formData,
      pass,
      selectedTiers,
      totalCents: attendeeRecord.totalCents,
    };
  }

  /* ==========================================================================
     Calendar Integration Helpers
     ========================================================================== */

  getGoogleCalendarUrl() {
    return generateGoogleCalendarUrl(this.getEventData());
  }

  getIcsContent() {
    return generateIcsContent(this.getEventData());
  }

  downloadIcs(filename) {
    const fname = filename || `${this.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.ics`;
    return downloadIcsFile(fname, this.getIcsContent());
  }
}
