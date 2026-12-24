/**
 * OpenBook Core Engine (Headless)
 * Pure JavaScript domain logic for appointment scheduling, slot calculation,
 * calendar synchronization, and messaging integration.
 * Zero DOM or runtime dependencies. 100% Node.js & browser portable.
 */

import {
  getUserTimezone,
  isValidTimezone,
  parseLocalToUtc,
  formatTime,
  formatDate,
  getCompactUtcIso,
  formatSlotLabel,
  getTimezoneParts
} from './timezone.js';

import { generateIcs as createIcsContent, escapeIcsText } from './ics.js';

/**
 * Sanitizes phone numbers to standard international digits (E.164 compatible).
 * @param {string} phone
 * @returns {string} Digits only
 */
export function sanitizePhone(phone) {
  if (!phone) return '';
  return String(phone).replace(/[^\d]/g, '');
}

/**
 * Formats monetary amounts with currency symbol or code.
 * @param {number|string} price
 * @param {string} [currency='$']
 * @returns {string}
 */
export function formatPrice(price, currency = '$') {
  if (price === 0 || price === '0' || price === 'free' || price === 'Free') {
    return 'Free';
  }
  const num = typeof price === 'number' ? price : parseFloat(price);
  if (isNaN(num)) return String(price);

  const formattedNum = num.toLocaleString('en-US', {
    minimumFractionDigits: Number.isInteger(num) ? 0 : 2,
    maximumFractionDigits: 2
  });

  // Prefix symbols if standard short symbol, otherwise suffix
  if (['$', '€', '£', '₹', '¥'].includes(currency)) {
    return `${currency}${formattedNum}`;
  }
  return `${formattedNum} ${currency}`;
}

export class OpenBookCore {
  /**
   * @param {Object} [config={}]
   * @param {Array} [config.services=[]]
   * @param {string} [config.timezone]
   * @param {number} [config.startHour=9]
   * @param {number} [config.endHour=17]
   * @param {number} [config.slotInterval=30]
   * @param {number} [config.buffer=0]
   * @param {Array<string|number>} [config.blockedDates=[]]
   * @param {Object<string, Array<string>>} [config.blockedSlots={}]
   * @param {boolean} [config.pastSlotFiltering=true]
   * @param {string} [config.currency='$']
   * @param {string} [config.whatsapp='']
   */
  constructor(config = {}) {
    this.services = [];
    this.timezone = config.timezone && isValidTimezone(config.timezone)
      ? config.timezone
      : getUserTimezone();
    this.startHour = Number.isInteger(config.startHour) ? config.startHour : 9;
    this.endHour = Number.isInteger(config.endHour) ? config.endHour : 17;
    this.slotInterval = config.slotInterval || 30;
    this.buffer = config.buffer || 0;
    this.blockedDates = Array.isArray(config.blockedDates) ? [...config.blockedDates] : [];
    this.blockedSlots = config.blockedSlots ? { ...config.blockedSlots } : {};
    this.pastSlotFiltering = config.pastSlotFiltering !== false;
    this.currency = config.currency || '$';
    this.whatsapp = config.whatsapp || '';

    // Active state
    this.selectedServiceId = null;
    this.selectedDate = null;
    this.selectedSlot = null;
    this.clientInfo = { name: '', email: '', phone: '', notes: '' };

    if (config.services) {
      this.setServices(config.services);
    }
  }

  /**
   * Configures the service catalog.
   * @param {Array} services
   */
  setServices(services) {
    if (!Array.isArray(services)) {
      throw new TypeError('Services must be an array');
    }
    this.services = services.map((s, idx) => ({
      id: s.id || `srv-${idx + 1}`,
      title: s.title || `Service ${idx + 1}`,
      duration: parseInt(s.duration, 10) || 30,
      price: s.price !== undefined ? s.price : 0,
      currency: s.currency || this.currency,
      description: s.description || '',
      location: s.location || ''
    }));

    if (!this.selectedServiceId && this.services.length > 0) {
      this.selectedServiceId = this.services[0].id;
    }
  }

  getServices() {
    return [...this.services];
  }

  getService(serviceId) {
    return this.services.find(s => s.id === serviceId) || null;
  }

  getSelectedService() {
    return this.getService(this.selectedServiceId) || this.services[0] || null;
  }

  selectService(serviceId) {
    const service = this.getService(serviceId);
    if (!service) return false;
    this.selectedServiceId = serviceId;
    return true;
  }

  selectDate(dateStr) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
      throw new Error('Date must be in YYYY-MM-DD format');
    }
    this.selectedDate = dateStr;
    this.selectedSlot = null;
  }

  selectSlot(timeStr) {
    this.selectedSlot = timeStr;
  }

  setClientInfo(info = {}) {
    this.clientInfo = {
      name: info.name ? String(info.name).trim() : '',
      email: info.email ? String(info.email).trim() : '',
      phone: info.phone ? String(info.phone).trim() : '',
      notes: info.notes ? String(info.notes).trim() : ''
    };
  }

  setTimezone(tz) {
    if (isValidTimezone(tz)) {
      this.timezone = tz;
      return true;
    }
    return false;
  }

  /**
   * Checks if a specific calendar date (YYYY-MM-DD) is blocked.
   * Supports specific dates ('2026-11-01') and days of week (0=Sunday, 6=Saturday).
   * @param {string} dateStr
   * @returns {boolean}
   */
  isDateBlocked(dateStr) {
    if (this.blockedDates.includes(dateStr)) return true;

    const [y, m, d] = dateStr.split('-').map(Number);
    // Use UTC for day of week to prevent local timezone shift
    const dayOfWeek = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    return this.blockedDates.includes(dayOfWeek);
  }

  /**
   * Calculates all available slots for a given date.
   * @param {string} dateStr - 'YYYY-MM-DD'
   * @param {string} [serviceId] - defaults to selected service
   * @param {string} [tz] - defaults to instance timezone
   * @returns {Array<Object>}
   */
  getSlots(dateStr = this.selectedDate, serviceId = this.selectedServiceId, tz = this.timezone) {
    if (!dateStr) return [];
    const service = this.getService(serviceId) || this.getSelectedService();
    if (!service) return [];

    if (this.isDateBlocked(dateStr)) return [];

    const duration = service.duration;
    const interval = this.slotInterval || duration;
    const buffer = this.buffer || 0;
    const step = interval + buffer;

    const startMinute = this.startHour * 60;
    const endMinute = this.endHour * 60;
    const blockedForDate = this.blockedSlots[dateStr] || [];

    // Current time in target timezone for past slot filtering
    const now = new Date();
    const todayParts = getTimezoneParts(now, tz);
    const todayStr = `${todayParts.year}-${String(todayParts.month).padStart(2, '0')}-${String(todayParts.day).padStart(2, '0')}`;
    const isToday = dateStr === todayStr;
    const currentMinutes = todayParts.hour * 60 + todayParts.minute;

    // Past date check
    if (this.pastSlotFiltering && dateStr < todayStr) {
      return [];
    }

    const slots = [];

    for (let current = startMinute; current + duration <= endMinute; current += step) {
      const h = Math.floor(current / 60);
      const m = current % 60;
      const timeStr = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;

      // End time
      const endTotal = current + duration;
      const endH = Math.floor(endTotal / 60);
      const endM = endTotal % 60;
      const endTimeStr = `${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`;

      // Check blocked slots
      if (blockedForDate.includes(timeStr)) {
        continue;
      }

      // Past slot filtering if date is today
      if (this.pastSlotFiltering && isToday && current <= currentMinutes) {
        continue;
      }

      const utcStart = parseLocalToUtc(dateStr, timeStr, tz);
      const utcEnd = new Date(utcStart.getTime() + duration * 60000);

      slots.push({
        time: timeStr,
        endTime: endTimeStr,
        duration,
        available: true,
        utcStart,
        utcEnd,
        utcIsoStart: utcStart.toISOString(),
        utcIsoEnd: utcEnd.toISOString(),
        formattedLabel: formatSlotLabel(timeStr, duration)
      });
    }

    return slots;
  }

  /**
   * Verifies if a given date has at least one open slot.
   * @param {string} dateStr
   * @param {string} [serviceId]
   * @param {string} [tz]
   * @returns {boolean}
   */
  isDateAvailable(dateStr, serviceId = this.selectedServiceId, tz = this.timezone) {
    const slots = this.getSlots(dateStr, serviceId, tz);
    return slots.length > 0;
  }

  /**
   * Generates calendar days matrix for a month with availability status.
   * @param {number} year
   * @param {number} month - 1-indexed (1=January, 12=December)
   * @param {string} [serviceId]
   * @param {string} [tz]
   * @returns {Array<Object>}
   */
  getAvailableDatesInMonth(year, month, serviceId = this.selectedServiceId, tz = this.timezone) {
    const daysInMonth = new Date(year, month, 0).getDate();
    const result = [];

    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const available = this.isDateAvailable(dateStr, serviceId, tz);
      result.push({
        date: dateStr,
        day,
        available
      });
    }

    return result;
  }

  /**
   * Compiles the full booking summary object for submission and confirmation.
   * @returns {Object}
   */
  getBookingSummary() {
    const service = this.getSelectedService();
    if (!service || !this.selectedDate || !this.selectedSlot) {
      return null;
    }

    const slots = this.getSlots(this.selectedDate, service.id, this.timezone);
    const slotObj = slots.find(s => s.time === this.selectedSlot);

    const utcStart = slotObj ? slotObj.utcStart : parseLocalToUtc(this.selectedDate, this.selectedSlot, this.timezone);
    const utcEnd = slotObj ? slotObj.utcEnd : new Date(utcStart.getTime() + service.duration * 60000);

    return {
      service: { ...service },
      date: this.selectedDate,
      time: this.selectedSlot,
      endTime: slotObj ? slotObj.endTime : '',
      duration: service.duration,
      price: service.price,
      currency: service.currency || this.currency,
      formattedPrice: formatPrice(service.price, service.currency || this.currency),
      formattedDate: formatDate(utcStart, this.timezone),
      formattedTime: formatTime(utcStart, this.timezone),
      timezone: this.timezone,
      utcStart,
      utcEnd,
      utcIsoStart: utcStart.toISOString(),
      utcIsoEnd: utcEnd.toISOString(),
      client: { ...this.clientInfo }
    };
  }

  /**
   * Generates a 1-click Google Calendar URL adhering to RFC 3986 and ISO 8601 UTC.
   * @param {Object} [booking=this.getBookingSummary()]
   * @returns {string}
   */
  generateGoogleCalendarUrl(booking = this.getBookingSummary()) {
    if (!booking) return '';

    const title = booking.service.title;
    const startCompact = getCompactUtcIso(booking.utcStart);
    const endCompact = getCompactUtcIso(booking.utcEnd);
    const dates = `${startCompact}/${endCompact}`;

    let details = `Booking: ${booking.service.title} (${booking.duration} mins)\n` +
      `Price: ${booking.formattedPrice}\n` +
      `Client: ${booking.client.name || 'Guest'}`;
    if (booking.client.email) details += `\nEmail: ${booking.client.email}`;
    if (booking.client.phone) details += `\nPhone: ${booking.client.phone}`;
    if (booking.client.notes) details += `\nNotes: ${booking.client.notes}`;

    const location = booking.service.location || 'Convertix Studio / Online';

    const params = new URLSearchParams({
      action: 'TEMPLATE',
      text: title,
      dates,
      details,
      location
    });

    return `https://calendar.google.com/calendar/render?${params.toString()}`;
  }

  /**
   * Generates an RFC 5545 compliant .ics string for the booking.
   * @param {Object} [booking=this.getBookingSummary()]
   * @returns {string}
   */
  generateIcs(booking = this.getBookingSummary()) {
    if (!booking) return '';

    let description = `Service: ${booking.service.title} (${booking.duration} mins)\n` +
      `Price: ${booking.formattedPrice}\n` +
      `Client: ${booking.client.name || 'Guest'}`;
    if (booking.client.email) description += `\nEmail: ${booking.client.email}`;
    if (booking.client.phone) description += `\nPhone: ${booking.client.phone}`;
    if (booking.client.notes) description += `\nNotes: ${booking.client.notes}`;

    return createIcsContent({
      summary: booking.service.title,
      description,
      location: booking.service.location || 'Online',
      startDate: booking.utcStart,
      endDate: booking.utcEnd
    });
  }

  /**
   * Generates an E.164 sanitized WhatsApp confirmation deep link.
   * @param {Object} [booking=this.getBookingSummary()]
   * @param {string} [phone=this.whatsapp]
   * @returns {string}
   */
  generateWhatsAppUrl(booking = this.getBookingSummary(), phone = this.whatsapp) {
    const cleanPhone = sanitizePhone(phone);
    if (!booking) return '';

    const lines = [
      '*New Booking Request*',
      `• *Service*: ${booking.service.title} (${booking.duration} mins)`,
      `• *Date*: ${booking.formattedDate}`,
      `• *Time*: ${booking.time} (${booking.timezone})`,
      `• *Price*: ${booking.formattedPrice}`,
      `• *Name*: ${booking.client.name || 'Client'}`
    ];

    if (booking.client.email) lines.push(`• *Email*: ${booking.client.email}`);
    if (booking.client.phone) lines.push(`• *Phone*: ${booking.client.phone}`);
    if (booking.client.notes) lines.push(`• *Notes*: ${booking.client.notes}`);

    const message = lines.join('\n');
    const encoded = encodeURIComponent(message);

    if (cleanPhone) {
      return `https://wa.me/${cleanPhone}?text=${encoded}`;
    }
    return `https://api.whatsapp.com/send?text=${encoded}`;
  }
}
