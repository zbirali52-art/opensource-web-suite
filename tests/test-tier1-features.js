/**
 * OpenSource Web Suite — Test Suite: Tier 1
 * Feature Coverage (>=5 test cases per feature across all 5 modules)
 * Pure Node.js with zero external dependencies (using node:assert/strict).
 */

import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

// OpenBook imports
import { OpenBookCore, formatPrice, sanitizePhone } from '../src/book/core.js';
import {
  getUserTimezone,
  isValidTimezone,
  getTimezoneParts,
  parseLocalToUtc,
  getTimezoneOffsetMinutes,
  getCompactUtcIso,
  formatSlotLabel,
} from '../src/book/timezone.js';
import {
  generateIcs as createBookIcs,
  escapeIcsText as escapeBookIcsText,
  foldIcsLine as foldBookIcsLine,
  generateUid as generateBookUid,
} from '../src/book/ics.js';

// OpenForms imports
import { OpenFormsCore, evaluateCondition, validateFile, simulateFileUpload } from '../src/forms/core.js';
import { validateValue, validateForm } from '../src/forms/validation.js';
import {
  serializeNetlify,
  serializeWebhook,
  serializeWhatsApp,
} from '../src/forms/submission.js';

// OpenStore imports
import { OpenStoreCore } from '../src/store/core.js';
import {
  CouponEngine,
  formatCurrency,
  dollarsToCents,
  toCents,
} from '../src/store/coupon.js';
import {
  generateOrderReference,
  generateWhatsAppOrderText,
  generateWhatsAppCheckoutUrl,
  generateStripePayload,
  generateReceiptHtml,
} from '../src/store/receipt.js';

// OpenEvents imports
import { OpenEventsCore } from '../src/events/core.js';
import {
  formatUtcIsoDate,
  escapeIcsText as escapeEventIcsText,
  foldIcsLine as foldEventIcsLine,
  generateGoogleCalendarUrl as generateEventGoogleCalUrl,
  generateIcsContent as generateEventIcsContent,
} from '../src/events/calendar.js';
import {
  generatePassId,
  generateSvgBarcode,
  createAttendeePass,
  generatePassHtml,
} from '../src/events/pass.js';

// OpenBlog imports
import { OpenBlogCore, calculateReadingTime, highlightTokens, formatTagLabel } from '../src/blog/core.js';
import {
  parseMarkdown,
  extractFrontmatter,
  stripMarkdown,
  slugify,
  escapeHtml,
  sanitizeUrl,
  sanitizeHtml,
} from '../src/blog/parser.js';
import { getShareUrl, getSocialShareLinks, copyToClipboard, sharePost } from '../src/blog/share.js';

/**
 * Lightweight test runner helper
 */
export async function runTier1() {
  const stats = {
    name: 'Tier 1: Feature Coverage',
    total: 0,
    passed: 0,
    failed: 0,
    errors: [],
    startTime: Date.now(),
  };

  function test(name, fn) {
    stats.total++;
    try {
      fn();
      stats.passed++;
      // console.log(`  \x1b[32m✔\x1b[0m ${name}`);
    } catch (err) {
      stats.failed++;
      stats.errors.push({ name, error: err });
      console.error(`  \x1b[31m✖ [FAIL]\x1b[0m ${name}`);
      console.error(`    ${err.message}`);
    }
  }

  async function testAsync(name, fn) {
    stats.total++;
    try {
      await fn();
      stats.passed++;
      // console.log(`  \x1b[32m✔\x1b[0m ${name}`);
    } catch (err) {
      stats.failed++;
      stats.errors.push({ name, error: err });
      console.error(`  \x1b[31m✖ [FAIL]\x1b[0m ${name}`);
      console.error(`    ${err.message}`);
    }
  }

  console.log(`\n\x1b[1m\x1b[34m============================================================\x1b[0m`);
  console.log(`\x1b[1m\x1b[34m RUNNING TIER 1: FEATURE COVERAGE (>=5 PER FEATURE)\x1b[0m`);
  console.log(`\x1b[1m\x1b[34m============================================================\x1b[0m\n`);

  /* ==========================================================================
     MODULE 1: OPENBOOK (<open-book>)
     ========================================================================== */

  // Feature 1: Service Selection
  test('OpenBook F-01.1: Initializes catalog and automatically selects first service by default', () => {
    const book = new OpenBookCore({
      services: [
        { id: 'clean', title: 'Teeth Cleaning', duration: 45, price: 99 },
        { id: 'checkup', title: 'Consultation', duration: 30, price: 50 },
      ],
    });
    assert.strictEqual(book.getServices().length, 2);
    const selected = book.getSelectedService();
    assert.strictEqual(selected.id, 'clean');
    assert.strictEqual(selected.title, 'Teeth Cleaning');
  });

  test('OpenBook F-01.2: Selects specific service by valid ID', () => {
    const book = new OpenBookCore({
      services: [
        { id: 'srv1', title: 'Service 1', duration: 30, price: 40 },
        { id: 'srv2', title: 'Service 2', duration: 60, price: 80 },
      ],
    });
    const success = book.selectService('srv2');
    assert.strictEqual(success, true);
    assert.strictEqual(book.getSelectedService().id, 'srv2');
    assert.strictEqual(book.getSelectedService().duration, 60);
  });

  test('OpenBook F-01.3: Selecting invalid service ID returns false and preserves current selection', () => {
    const book = new OpenBookCore({
      services: [{ id: 'srv1', title: 'Service 1', duration: 30, price: 40 }],
    });
    const success = book.selectService('non-existent-id');
    assert.strictEqual(success, false);
    assert.strictEqual(book.getSelectedService().id, 'srv1');
  });

  test('OpenBook F-01.4: formatPrice formats standard currency symbols and Free labels correctly', () => {
    assert.strictEqual(formatPrice(0, '$'), 'Free');
    assert.strictEqual(formatPrice('free', '$'), 'Free');
    assert.strictEqual(formatPrice(45, '$'), '$45');
    assert.strictEqual(formatPrice(45.5, '$'), '$45.50');
    assert.strictEqual(formatPrice(100, 'EUR'), '100 EUR');
  });

  test('OpenBook F-01.5: Service catalog normalization assigns fallback IDs, titles, and duration', () => {
    const book = new OpenBookCore({
      services: [{ price: 25 }, { title: 'Custom' }],
    });
    const services = book.getServices();
    assert.strictEqual(services[0].id, 'srv-1');
    assert.strictEqual(services[0].title, 'Service 1');
    assert.strictEqual(services[0].duration, 30);
    assert.strictEqual(services[1].id, 'srv-2');
    assert.strictEqual(services[1].title, 'Custom');
  });

  // Feature 2: Date & Slot Math
  test('OpenBook F-02.1: Generates stepping slots between startHour and endHour', () => {
    const book = new OpenBookCore({
      startHour: 9,
      endHour: 11,
      slotInterval: 30,
      buffer: 0,
      pastSlotFiltering: false,
      services: [{ id: 's1', duration: 30 }],
    });
    const slots = book.getSlots('2028-06-15', 's1', 'UTC');
    assert.strictEqual(slots.length, 4);
    assert.strictEqual(slots[0].time, '09:00');
    assert.strictEqual(slots[0].endTime, '09:30');
    assert.strictEqual(slots[3].time, '10:30');
    assert.strictEqual(slots[3].endTime, '11:00');
  });

  test('OpenBook F-02.2: Buffer interval correctly offsets consecutive slot starts', () => {
    const book = new OpenBookCore({
      startHour: 9,
      endHour: 11,
      slotInterval: 30,
      buffer: 15, // 30m duration + 15m buffer = 45m step
      pastSlotFiltering: false,
      services: [{ id: 's1', duration: 30 }],
    });
    const slots = book.getSlots('2028-06-15', 's1', 'UTC');
    // 09:00 (ends 09:30) -> next starts 09:45 (ends 10:15) -> next starts 10:30 (ends 11:00)
    assert.strictEqual(slots.length, 3);
    assert.strictEqual(slots[0].time, '09:00');
    assert.strictEqual(slots[1].time, '09:45');
    assert.strictEqual(slots[2].time, '10:30');
  });

  test('OpenBook F-02.3: Blocked dates return zero available slots', () => {
    const book = new OpenBookCore({
      startHour: 9,
      endHour: 17,
      blockedDates: ['2028-12-25'],
      pastSlotFiltering: false,
      services: [{ id: 's1', duration: 30 }],
    });
    assert.strictEqual(book.isDateBlocked('2028-12-25'), true);
    const slots = book.getSlots('2028-12-25', 's1', 'UTC');
    assert.strictEqual(slots.length, 0);
  });

  test('OpenBook F-02.4: Blocked slots on a date are omitted from available slots', () => {
    const book = new OpenBookCore({
      startHour: 9,
      endHour: 11,
      slotInterval: 30,
      blockedSlots: { '2028-07-10': ['09:30'] },
      pastSlotFiltering: false,
      services: [{ id: 's1', duration: 30 }],
    });
    const slots = book.getSlots('2028-07-10', 's1', 'UTC');
    assert.strictEqual(slots.length, 3);
    assert.deepStrictEqual(slots.map(s => s.time), ['09:00', '10:00', '10:30']);
  });

  test('OpenBook F-02.5: formatSlotLabel renders 24h and 12h formats', () => {
    assert.strictEqual(formatSlotLabel('09:00', 45, { hour12: false }), '09:00 - 09:45');
    assert.strictEqual(formatSlotLabel('09:00', 45, { hour12: true }), '9:00 AM - 9:45 AM');
    assert.strictEqual(formatSlotLabel('14:30', 60, { hour12: true }), '2:30 PM - 3:30 PM');
    assert.strictEqual(formatSlotLabel('11:30', 45, { hour12: true }), '11:30 AM - 12:15 PM');
    assert.strictEqual(formatSlotLabel('23:00', 60, { hour12: false }), '23:00 - 00:00');
  });

  // Feature 3: Timezone Awareness
  test('OpenBook F-03.1: getUserTimezone returns valid timezone string or UTC', () => {
    const tz = getUserTimezone();
    assert.strictEqual(typeof tz, 'string');
    assert.ok(tz.length > 0);
  });

  test('OpenBook F-03.2: isValidTimezone distinguishes valid IANA zones from invalid strings', () => {
    assert.strictEqual(isValidTimezone('America/New_York'), true);
    assert.strictEqual(isValidTimezone('Europe/London'), true);
    assert.strictEqual(isValidTimezone('Asia/Tokyo'), true);
    assert.strictEqual(isValidTimezone('UTC'), true);
    assert.strictEqual(isValidTimezone('Mars/Olympus_Mons'), false);
    assert.strictEqual(isValidTimezone(''), false);
    assert.strictEqual(isValidTimezone(null), false);
  });

  test('OpenBook F-03.3: getTimezoneParts extracts correct components in target timezone', () => {
    // 2028-01-15T15:30:00Z -> In America/New_York (UTC-5 in standard time) it is 10:30:00
    const utcDate = new Date('2028-01-15T15:30:00Z');
    const parts = getTimezoneParts(utcDate, 'America/New_York');
    assert.strictEqual(parts.year, 2028);
    assert.strictEqual(parts.month, 1);
    assert.strictEqual(parts.day, 15);
    assert.strictEqual(parts.hour, 10);
    assert.strictEqual(parts.minute, 30);
  });

  test('OpenBook F-03.4: parseLocalToUtc converts local time in IANA zone to exact UTC timestamp', () => {
    // 10:00 in America/New_York on 2028-01-15 (UTC-5) -> 15:00 UTC
    const utc = parseLocalToUtc('2028-01-15', '10:00', 'America/New_York');
    assert.strictEqual(utc.toISOString(), '2028-01-15T15:00:00.000Z');
  });

  test('OpenBook F-03.5: getTimezoneOffsetMinutes calculates correct offset in minutes', () => {
    const dateWinter = new Date('2028-01-15T12:00:00Z');
    const offsetNY = getTimezoneOffsetMinutes(dateWinter, 'America/New_York');
    assert.strictEqual(offsetNY, -300); // -5 hours = -300 minutes
    const offsetUTC = getTimezoneOffsetMinutes(dateWinter, 'UTC');
    assert.strictEqual(offsetUTC, 0);
  });

  // Feature 4: Google Calendar Sync
  test('OpenBook F-04.1: generateGoogleCalendarUrl contains base action=TEMPLATE', () => {
    const book = new OpenBookCore({
      services: [{ id: 's1', title: 'Dental Clean', duration: 45, price: 80 }],
    });
    book.selectDate('2028-06-15');
    book.selectSlot('10:00');
    const url = book.generateGoogleCalendarUrl();
    assert.ok(url.startsWith('https://calendar.google.com/calendar/render?'));
    assert.ok(url.includes('action=TEMPLATE'));
  });

  test('OpenBook F-04.2: Google Calendar URL text parameter matches service title', () => {
    const book = new OpenBookCore({
      services: [{ id: 's1', title: 'Consultation & X-Ray', duration: 45 }],
    });
    book.selectDate('2028-06-15');
    book.selectSlot('10:00');
    const url = new URL(book.generateGoogleCalendarUrl());
    assert.strictEqual(url.searchParams.get('text'), 'Consultation & X-Ray');
  });

  test('OpenBook F-04.3: Google Calendar URL dates parameter matches ISO 8601 UTC interval', () => {
    const book = new OpenBookCore({
      timezone: 'UTC',
      services: [{ id: 's1', title: 'Service', duration: 60 }],
    });
    book.selectDate('2028-06-15');
    book.selectSlot('10:00');
    const url = new URL(book.generateGoogleCalendarUrl());
    const dates = url.searchParams.get('dates');
    assert.strictEqual(dates, '20280615T100000Z/20280615T110000Z');
  });

  test('OpenBook F-04.4: Google Calendar URL details contains client name, email, and notes', () => {
    const book = new OpenBookCore({
      services: [{ id: 's1', title: 'Consultation', duration: 30, price: 50 }],
    });
    book.selectDate('2028-06-15');
    book.selectSlot('10:00');
    book.setClientInfo({ name: 'Alice Smith', email: 'alice@example.com', notes: 'First visit' });
    const url = new URL(book.generateGoogleCalendarUrl());
    const details = url.searchParams.get('details');
    assert.ok(details.includes('Alice Smith'));
    assert.ok(details.includes('alice@example.com'));
    assert.ok(details.includes('First visit'));
  });

  test('OpenBook F-04.5: Google Calendar URL includes location if configured', () => {
    const book = new OpenBookCore({
      services: [{ id: 's1', title: 'In-Person Dental', duration: 30, location: 'Suite 400, NY' }],
    });
    book.selectDate('2028-06-15');
    book.selectSlot('10:00');
    const url = new URL(book.generateGoogleCalendarUrl());
    assert.strictEqual(url.searchParams.get('location'), 'Suite 400, NY');
  });

  // Feature 5: RFC 5545 .ics Export
  test('OpenBook F-05.1: generateIcs includes VCALENDAR and VEVENT boundaries', () => {
    const ics = createBookIcs({
      summary: 'Appointment',
      startDate: new Date('2028-06-15T10:00:00Z'),
      endDate: new Date('2028-06-15T10:45:00Z'),
    });
    assert.ok(ics.includes('BEGIN:VCALENDAR'));
    assert.ok(ics.includes('VERSION:2.0'));
    assert.ok(ics.includes('BEGIN:VEVENT'));
    assert.ok(ics.includes('SUMMARY:Appointment'));
    assert.ok(ics.includes('END:VEVENT'));
    assert.ok(ics.includes('END:VCALENDAR'));
  });

  test('OpenBook F-05.2: RFC 5545 strictly uses CRLF (\\r\\n) line endings', () => {
    const ics = createBookIcs({
      summary: 'Appointment',
      startDate: new Date('2028-06-15T10:00:00Z'),
      endDate: new Date('2028-06-15T10:45:00Z'),
    });
    // Check that every line is terminated with \r\n and no solitary \n exists
    const lines = ics.split('\r\n');
    assert.ok(lines.length > 5);
    for (let i = 0; i < lines.length - 1; i++) {
      assert.ok(!lines[i].includes('\r'));
      assert.ok(!lines[i].includes('\n'));
    }
  });

  test('OpenBook F-05.3: escapeIcsText properly escapes semicolons, commas, backslashes, and newlines', () => {
    const raw = 'Dr. Sharma, MD; Suite \\404\nFloor 4';
    const escaped = escapeBookIcsText(raw);
    assert.strictEqual(escaped, 'Dr. Sharma\\, MD\\; Suite \\\\404\\nFloor 4');
  });

  test('OpenBook F-05.4: foldIcsLine folds lines exceeding 75 octets with space continuation', () => {
    const longLine = 'DESCRIPTION:This is an extremely long calendar description intended to verify strict RFC 5545 Section 3.1 line folding adherence.';
    const folded = foldBookIcsLine(longLine, 75);
    const parts = folded.split('\r\n');
    assert.ok(parts.length > 1);
    assert.ok(parts[0].length <= 75);
    assert.ok(parts[1].startsWith(' '));
  });

  test('OpenBook F-05.5: generateUid generates unique event IDs adhering to standard pattern', () => {
    const uid1 = generateBookUid('book');
    const uid2 = generateBookUid('book');
    assert.notStrictEqual(uid1, uid2);
    assert.ok(uid1.startsWith('book-'));
    assert.ok(uid1.endsWith('@open-suite.org'));
  });

  // Feature 6: WhatsApp Confirmation
  test('OpenBook F-06.1: sanitizePhone extracts digits only and strips formatting', () => {
    assert.strictEqual(sanitizePhone('+1 (555) 234-5678'), '15552345678');
    assert.strictEqual(sanitizePhone('+91 98765-43210'), '919876543210');
    assert.strictEqual(sanitizePhone(''), '');
    assert.strictEqual(sanitizePhone(null), '');
    assert.strictEqual(sanitizePhone(1234567), '1234567');
  });

  test('OpenBook F-06.2: generateWhatsAppUrl generates valid wa.me link with phone', () => {
    const book = new OpenBookCore({
      whatsapp: '+1-555-0199',
      services: [{ id: 's1', title: 'Consultation', duration: 30, price: 50 }],
    });
    book.selectDate('2028-06-15');
    book.selectSlot('10:00');
    book.setClientInfo({ name: 'Bob' });
    const url = book.generateWhatsAppUrl();
    assert.ok(url.startsWith('https://wa.me/15550199?text='));
  });

  test('OpenBook F-06.3: WhatsApp message text includes service, date, time, and client name', () => {
    const book = new OpenBookCore({
      whatsapp: '15550199',
      services: [{ id: 's1', title: 'Root Canal', duration: 60, price: 300 }],
    });
    book.selectDate('2028-06-15');
    book.selectSlot('14:30');
    book.setClientInfo({ name: 'Charlie', phone: '555-9999' });
    const url = new URL(book.generateWhatsAppUrl());
    const text = url.searchParams.get('text');
    assert.ok(text.includes('*New Booking Request*'));
    assert.ok(text.includes('Root Canal'));
    assert.ok(text.includes('14:30'));
    assert.ok(text.includes('Charlie'));
    assert.ok(text.includes('555-9999'));
  });

  test('OpenBook F-06.4: Fallback URL used when no phone is specified', () => {
    const book = new OpenBookCore({
      whatsapp: '',
      services: [{ id: 's1', title: 'Consultation', duration: 30 }],
    });
    book.selectDate('2028-06-15');
    book.selectSlot('10:00');
    const url = book.generateWhatsAppUrl();
    assert.ok(url.startsWith('https://api.whatsapp.com/send?text='));
  });

  test('OpenBook F-06.5: getBookingSummary compiles structured booking snapshot', () => {
    const book = new OpenBookCore({
      timezone: 'UTC',
      services: [{ id: 's1', title: 'Whitening', duration: 45, price: 120 }],
    });
    book.selectDate('2028-06-15');
    book.selectSlot('11:00');
    book.setClientInfo({ name: 'Diana' });
    const summary = book.getBookingSummary();
    assert.strictEqual(summary.service.title, 'Whitening');
    assert.strictEqual(summary.date, '2028-06-15');
    assert.strictEqual(summary.time, '11:00');
    assert.strictEqual(summary.duration, 45);
    assert.strictEqual(summary.client.name, 'Diana');
    assert.strictEqual(summary.utcIsoStart, '2028-06-15T11:00:00.000Z');
  });

  /* ==========================================================================
     MODULE 2: OPENFORMS (<open-forms>)
     ========================================================================== */

  // Feature 8: Multi-Step Wizard
  test('OpenForms F-08.1: Wizard initializes at step 0', () => {
    const forms = new OpenFormsCore({
      steps: [
        { id: 's1', title: 'Step 1', fields: [{ id: 'name', type: 'text' }] },
        { id: 's2', title: 'Step 2', fields: [{ id: 'email', type: 'email' }] },
      ],
    });
    assert.strictEqual(forms.currentStepIndex, 0);
    assert.strictEqual(forms.getCurrentStep().id, 's1');
  });

  test('OpenForms F-08.2: nextStep advances sequentially when validation succeeds', () => {
    const forms = new OpenFormsCore({
      steps: [
        { id: 's1', fields: [{ id: 'name', type: 'text', required: true }] },
        { id: 's2', fields: [{ id: 'email', type: 'text' }] },
      ],
    });
    forms.setFieldValue('name', 'John Doe');
    const res = forms.nextStep();
    assert.strictEqual(res.success, true);
    assert.strictEqual(forms.currentStepIndex, 1);
  });

  test('OpenForms F-08.3: nextStep blocked when validation fails on required field', () => {
    const forms = new OpenFormsCore({
      steps: [
        { id: 's1', fields: [{ id: 'name', type: 'text', required: true }] },
        { id: 's2', fields: [{ id: 'email', type: 'text' }] },
      ],
    });
    const res = forms.nextStep();
    assert.strictEqual(res.success, false);
    assert.strictEqual(forms.currentStepIndex, 0);
    assert.ok(res.errors.name);
  });

  test('OpenForms F-08.4: prevStep returns to previous step in navigation history', () => {
    const forms = new OpenFormsCore({
      steps: [
        { id: 's1', fields: [] },
        { id: 's2', fields: [] },
      ],
    });
    forms.nextStep();
    assert.strictEqual(forms.currentStepIndex, 1);
    const prevRes = forms.prevStep();
    assert.strictEqual(prevRes.success, true);
    assert.strictEqual(forms.currentStepIndex, 0);
  });

  test('OpenForms F-08.5: goToStep navigates directly to valid active step', () => {
    const forms = new OpenFormsCore({
      steps: [{ id: 's1' }, { id: 's2' }, { id: 's3' }],
    });
    const success = forms.goToStep(2);
    assert.strictEqual(success, true);
    assert.strictEqual(forms.currentStepIndex, 2);
  });

  // Feature 9: Progress Indication
  test('OpenForms F-09.1: Computes progress percentage correctly for initial step', () => {
    const forms = new OpenFormsCore({
      steps: [{ id: 's1' }, { id: 's2' }, { id: 's3' }, { id: 's4' }],
    });
    const progress = forms.getProgress();
    assert.strictEqual(progress.currentStep, 1);
    assert.strictEqual(progress.totalSteps, 4);
    assert.strictEqual(progress.percentage, 25);
  });

  test('OpenForms F-09.2: Progress percentage updates dynamically as steps advance', () => {
    const forms = new OpenFormsCore({
      steps: [{ id: 's1' }, { id: 's2' }, { id: 's3' }, { id: 's4' }],
    });
    forms.nextStep(); // step 2
    assert.strictEqual(forms.getProgress().percentage, 50);
    forms.nextStep(); // step 3
    assert.strictEqual(forms.getProgress().percentage, 75);
  });

  test('OpenForms F-09.3: Final step progress reaches 100%', () => {
    const forms = new OpenFormsCore({
      steps: [{ id: 's1' }, { id: 's2' }],
    });
    forms.nextStep();
    const progress = forms.getProgress();
    assert.strictEqual(progress.percentage, 100);
    assert.strictEqual(forms.isLastStep(), true);
  });

  test('OpenForms F-09.4: Progress calculation adapts when steps are dynamically skipped', () => {
    const forms = new OpenFormsCore({
      steps: [
        { id: 's1' },
        { id: 's2', skipIf: { field: 'skipOptional', operator: 'equals', value: true } },
        { id: 's3' },
      ],
      initialData: { skipOptional: true },
    });
    // Active steps are only s1 and s3 (2 total steps)
    const progress = forms.getProgress();
    assert.strictEqual(progress.totalSteps, 2);
    assert.strictEqual(progress.percentage, 50);
  });

  test('OpenForms F-09.5: isFirstStep and isLastStep flags are accurate', () => {
    const forms = new OpenFormsCore({
      steps: [{ id: 's1' }, { id: 's2' }],
    });
    assert.strictEqual(forms.isFirstStep(), true);
    assert.strictEqual(forms.isLastStep(), false);
    forms.nextStep();
    assert.strictEqual(forms.isFirstStep(), false);
    assert.strictEqual(forms.isLastStep(), true);
  });

  // Feature 10: Validation Engine
  test('OpenForms F-10.1: validateValue required rule catches empty string, null, and empty array', () => {
    assert.strictEqual(validateValue('', { required: true }).valid, false);
    assert.strictEqual(validateValue(null, { required: true }).valid, false);
    assert.strictEqual(validateValue([], { required: true }).valid, false);
    assert.strictEqual(validateValue('hello', { required: true }).valid, true);
  });

  test('OpenForms F-10.2: validateValue email rule verifies standard formats', () => {
    assert.strictEqual(validateValue('test@domain.com', { email: true }).valid, true);
    assert.strictEqual(validateValue('user.name+tag@sub.domain.org', { email: true }).valid, true);
    assert.strictEqual(validateValue('invalid-email', { email: true }).valid, false);
    assert.strictEqual(validateValue('user@domain', { email: true }).valid, false);
  });

  test('OpenForms F-10.3: validateValue phone rule checks valid numeric string length', () => {
    assert.strictEqual(validateValue('+1 (555) 019-2834', { phone: true }).valid, true);
    assert.strictEqual(validateValue('123', { phone: true }).valid, false); // too short
  });

  test('OpenForms F-10.4: validateValue min and max numerical bounds', () => {
    assert.strictEqual(validateValue(15, { min: 10, max: 20 }).valid, true);
    assert.strictEqual(validateValue(5, { min: 10 }).valid, false);
    assert.strictEqual(validateValue(25, { max: 20 }).valid, false);
  });

  test('OpenForms F-10.5: validateValue custom regex pattern and custom validator function', () => {
    const zipRule = { pattern: /^\d{5}$/ };
    assert.strictEqual(validateValue('90210', zipRule).valid, true);
    assert.strictEqual(validateValue('9021', zipRule).valid, false);

    const customRule = { custom: (val) => val === 'SECRET' || 'Must be SECRET' };
    assert.strictEqual(validateValue('SECRET', customRule).valid, true);
    assert.strictEqual(validateValue('WRONG', customRule).valid, false);
    assert.strictEqual(validateValue('WRONG', customRule).error, 'Must be SECRET');
  });

  // Feature 11: Dynamic Condition Branching
  test('OpenForms F-11.1: evaluateCondition equals and notEquals operators', () => {
    assert.strictEqual(evaluateCondition({ field: 'plan', operator: 'equals', value: 'pro' }, { plan: 'pro' }), true);
    assert.strictEqual(evaluateCondition({ field: 'plan', operator: 'equals', value: 'pro' }, { plan: 'free' }), false);
    assert.strictEqual(evaluateCondition({ field: 'plan', operator: 'notEquals', value: 'free' }, { plan: 'pro' }), true);
  });

  test('OpenForms F-11.2: evaluateCondition contains and notContains operators', () => {
    assert.strictEqual(evaluateCondition({ field: 'features', operator: 'contains', value: 'api' }, { features: ['ui', 'api'] }), true);
    assert.strictEqual(evaluateCondition({ field: 'features', operator: 'contains', value: 'cms' }, { features: ['ui', 'api'] }), false);
    assert.strictEqual(evaluateCondition({ field: 'title', operator: 'contains', value: 'studio' }, { title: 'Convertix Studio' }), true);
  });

  test('OpenForms F-11.3: evaluateCondition in and notIn operators', () => {
    const cond = { field: 'role', operator: 'in', value: ['admin', 'manager'] };
    assert.strictEqual(evaluateCondition(cond, { role: 'admin' }), true);
    assert.strictEqual(evaluateCondition(cond, { role: 'guest' }), false);
  });

  test('OpenForms F-11.4: evaluateCondition numeric greaterThan and lessThan operators', () => {
    assert.strictEqual(evaluateCondition({ field: 'budget', operator: 'greaterThan', value: 1000 }, { budget: 1500 }), true);
    assert.strictEqual(evaluateCondition({ field: 'budget', operator: 'lessThan', value: 1000 }, { budget: 500 }), true);
    assert.strictEqual(evaluateCondition({ field: 'budget', operator: 'greaterThan', value: 1000 }, { budget: 800 }), false);
  });

  test('OpenForms F-11.5: evaluateCondition compound all (AND) and any (OR) rules', () => {
    const compoundAnd = {
      all: [
        { field: 'tier', operator: 'equals', value: 'vip' },
        { field: 'age', operator: 'greaterThan', value: 18 },
      ],
    };
    assert.strictEqual(evaluateCondition(compoundAnd, { tier: 'vip', age: 25 }), true);
    assert.strictEqual(evaluateCondition(compoundAnd, { tier: 'vip', age: 16 }), false);

    const compoundOr = {
      any: [
        { field: 'country', operator: 'equals', value: 'US' },
        { field: 'country', operator: 'equals', value: 'CA' },
      ],
    };
    assert.strictEqual(evaluateCondition(compoundOr, { country: 'CA' }), true);
    assert.strictEqual(evaluateCondition(compoundOr, { country: 'UK' }), false);
  });

  // Feature 12: Simulated File Attachment
  test('OpenForms F-12.1: validateFile passes when file size is below maxSize', () => {
    const file = { name: 'document.pdf', size: 1024 * 1024, type: 'application/pdf' };
    const res = validateFile(file, { maxSize: '5MB' });
    assert.strictEqual(res.valid, true);
  });

  test('OpenForms F-12.2: validateFile rejects file exceeding maxSize', () => {
    const file = { name: 'huge_video.mp4', size: 10 * 1024 * 1024, type: 'video/mp4' };
    const res = validateFile(file, { maxSize: '5MB' });
    assert.strictEqual(res.valid, false);
    assert.ok(res.error.includes('maximum allowed size'));
  });

  test('OpenForms F-12.3: validateFile filters supported MIME types and file extensions', () => {
    const pdfFile = { name: 'invoice.pdf', size: 5000, type: 'application/pdf' };
    const exeFile = { name: 'setup.exe', size: 5000, type: 'application/x-msdownload' };
    assert.strictEqual(validateFile(pdfFile, { accept: '.pdf,.png' }).valid, true);
    assert.strictEqual(validateFile(exeFile, { accept: '.pdf,.png' }).valid, false);
  });

  test('OpenForms F-12.4: validateFile wildcard MIME types (image/*)', () => {
    const imgFile = { name: 'photo.jpg', size: 5000, type: 'image/jpeg' };
    const textFile = { name: 'notes.txt', size: 5000, type: 'text/plain' };
    assert.strictEqual(validateFile(imgFile, { accept: 'image/*' }).valid, true);
    assert.strictEqual(validateFile(textFile, { accept: 'image/*' }).valid, false);
  });

  await testAsync('OpenForms F-12.5: simulateFileUpload outputs dataUrl and status uploaded', async () => {
    const dummyFile = { name: 'receipt.png', size: 2048, type: 'image/png' };
    const progressLog = [];
    const uploadResult = await simulateFileUpload(dummyFile, (pct) => progressLog.push(pct));
    assert.strictEqual(uploadResult.status, 'uploaded');
    assert.strictEqual(uploadResult.progress, 100);
    assert.ok(uploadResult.dataUrl.startsWith('data:image/png;base64,'));
    assert.deepStrictEqual(progressLog, [30, 70, 100]);
  });

  // Feature 13: Dual-Mode Submission
  test('OpenForms F-13.1: serializeNetlify generates URLSearchParams with form-name and empty bot-field', () => {
    const params = serializeNetlify({ name: 'Alice', email: 'alice@test.com' }, { formName: 'contact-us' });
    assert.ok(params instanceof URLSearchParams);
    assert.strictEqual(params.get('form-name'), 'contact-us');
    assert.strictEqual(params.get('bot-field'), '');
    assert.strictEqual(params.get('name'), 'Alice');
    assert.strictEqual(params.get('email'), 'alice@test.com');
  });

  test('OpenForms F-13.2: serializeWebhook generates structured JSON payload with metadata', () => {
    const payload = serializeWebhook({ name: 'Bob' }, { formName: 'quote-form' });
    assert.strictEqual(payload.formName, 'quote-form');
    assert.strictEqual(payload.data.name, 'Bob');
    assert.ok(payload.timestamp);
    assert.ok(payload.metadata);
  });

  test('OpenForms F-13.3: serializeWhatsApp generates formatted wa.me deep link with fields', () => {
    const url = serializeWhatsApp({ service: 'Web Design', budget: '$5,000' }, '15550199', 'Client Intake');
    assert.ok(url.startsWith('https://wa.me/15550199?text='));
    const decoded = decodeURIComponent(url);
    assert.ok(decoded.includes('*New Submission: Client Intake*'));
    assert.ok(decoded.includes('Web Design'));
    assert.ok(decoded.includes('$5,000'));
  });

  test('OpenForms F-13.4: serializePayload respects active mode (netlify vs webhook vs whatsapp)', () => {
    const forms = new OpenFormsCore({
      mode: 'whatsapp',
      whatsapp: '15551234',
      steps: [{ id: 's1', fields: [{ id: 'fullName' }] }],
      initialData: { fullName: 'Emma' },
    });
    const waResult = forms.serializePayload();
    assert.strictEqual(typeof waResult, 'string');
    assert.ok(waResult.includes('wa.me/15551234'));

    forms.mode = 'netlify';
    const netResult = forms.serializePayload();
    assert.ok(netResult instanceof URLSearchParams);
  });

  await testAsync('OpenForms F-13.5: submit pipeline returns serialized payload on validation success', async () => {
    const forms = new OpenFormsCore({
      mode: 'webhook',
      steps: [{ id: 's1', fields: [{ id: 'email', type: 'email', required: true }] }],
      initialData: { email: 'valid@example.com' },
    });
    const res = await forms.submit();
    assert.strictEqual(res.success, true);
    assert.strictEqual(res.mode, 'webhook');
    assert.strictEqual(res.payload.data.email, 'valid@example.com');
  });

  /* ==========================================================================
     MODULE 3: OPENSTORE (<open-store>)
     ========================================================================== */

  // Feature 15: Searchable Catalog
  test('OpenStore F-15.1: Catalog normalizes product items into integer cents', () => {
    const store = new OpenStoreCore({
      products: [
        { id: 'p1', name: 'Shoes', price: 99.95 },
        { id: 'p2', name: 'Socks', priceCents: 1200 },
      ],
    });
    const p1 = store.getProduct('p1');
    const p2 = store.getProduct('p2');
    assert.strictEqual(p1.priceCents, 9995);
    assert.strictEqual(p2.priceCents, 1200);
  });

  test('OpenStore F-15.2: filterProducts searches by keyword across title, description, and tags', () => {
    const store = new OpenStoreCore({
      products: [
        { id: '1', name: 'Mechanical Keyboard', description: 'RGB backlit tactile switches', tags: ['gaming'] },
        { id: '2', name: 'Wireless Mouse', description: 'Ergonomic silent optical', tags: ['office'] },
      ],
    });
    const results = store.filterProducts({ search: 'backlit gaming' });
    assert.strictEqual(results.length, 1);
    assert.strictEqual(results[0].id, '1');
  });

  test('OpenStore F-15.3: filterProducts filters by category and inStockOnly', () => {
    const store = new OpenStoreCore({
      products: [
        { id: '1', name: 'Laptop', category: 'electronics', inStock: true },
        { id: '2', name: 'Phone', category: 'electronics', inStock: false },
        { id: '3', name: 'Notebook', category: 'stationery', inStock: true },
      ],
    });
    const electronics = store.filterProducts({ category: 'electronics', inStockOnly: true });
    assert.strictEqual(electronics.length, 1);
    assert.strictEqual(electronics[0].id, '1');
  });

  test('OpenStore F-15.4: filterProducts sorts by price-asc and price-desc', () => {
    const store = new OpenStoreCore({
      products: [
        { id: '1', name: 'Medium', priceCents: 2000 },
        { id: '2', name: 'Low', priceCents: 1000 },
        { id: '3', name: 'High', priceCents: 3000 },
      ],
    });
    const asc = store.filterProducts({ sort: 'price-asc' });
    assert.deepStrictEqual(asc.map(p => p.id), ['2', '1', '3']);
    const desc = store.filterProducts({ sort: 'price-desc' });
    assert.deepStrictEqual(desc.map(p => p.id), ['3', '1', '2']);
  });

  test('OpenStore F-15.5: getCategories returns unique category list with all included', () => {
    const store = new OpenStoreCore({
      products: [
        { id: '1', category: 'apparel' },
        { id: '2', category: 'gear' },
        { id: '3', category: 'apparel' },
      ],
    });
    const cats = store.getCategories();
    assert.ok(cats.includes('all'));
    assert.ok(cats.includes('apparel'));
    assert.ok(cats.includes('gear'));
    assert.strictEqual(cats.length, 3);
  });

  // Feature 16: Cart State & Quantity
  test('OpenStore F-16.1: addItem adds product to cart and updates line item total', () => {
    const store = new OpenStoreCore({
      products: [{ id: 'p1', name: 'Watch', priceCents: 5000, inStock: true }],
    });
    const res = store.addItem('p1', 2);
    assert.strictEqual(res.success, true);
    assert.strictEqual(store.getItemCount(), 2);
    assert.strictEqual(store.getSubtotalCents(), 10000);
  });

  test('OpenStore F-16.2: addItem with options generates unique composite item ID', () => {
    const store = new OpenStoreCore({
      products: [{ id: 'shirt', name: 'T-Shirt', priceCents: 2500, inStock: true }],
    });
    store.addItem('shirt', 1, { size: 'M', color: 'Blue' });
    store.addItem('shirt', 1, { size: 'L', color: 'Blue' });
    assert.strictEqual(store.items.length, 2);
    assert.strictEqual(store.getItemCount(), 2);
    assert.strictEqual(store.getSubtotalCents(), 5000);
  });

  test('OpenStore F-16.3: updateQuantity modifies quantity and recalculates line total', () => {
    const store = new OpenStoreCore({
      products: [{ id: 'p1', priceCents: 1500, inStock: true }],
    });
    store.addItem('p1', 1);
    store.updateQuantity('p1', 4);
    assert.strictEqual(store.getItemCount(), 4);
    assert.strictEqual(store.getSubtotalCents(), 6000);
  });

  test('OpenStore F-16.4: updateQuantity with 0 or negative removes item from cart', () => {
    const store = new OpenStoreCore({
      products: [{ id: 'p1', priceCents: 1500, inStock: true }],
    });
    store.addItem('p1', 2);
    store.updateQuantity('p1', 0);
    assert.strictEqual(store.getItemCount(), 0);
    assert.strictEqual(store.items.length, 0);
  });

  test('OpenStore F-16.5: Stock cap prevents adding more items than available in inventory', () => {
    const store = new OpenStoreCore({
      products: [{ id: 'p1', priceCents: 1000, stock: 3, inStock: true }],
    });
    const res1 = store.addItem('p1', 2);
    assert.strictEqual(res1.success, true);
    const res2 = store.addItem('p1', 2); // Exceeds stock (2 + 2 > 3)
    assert.strictEqual(res2.success, false);
    assert.ok(res2.reason.includes('Only 1 available in stock'));
    assert.strictEqual(store.getItemCount(), 2);
  });

  // Feature 17: Integer-Cent Math
  test('OpenStore F-17.1: dollarsToCents and toCents avoid floating-point drift', () => {
    assert.strictEqual(dollarsToCents(0.1 + 0.2), 30); // IEEE 754: 0.1+0.2 = 0.30000000000000004
    assert.strictEqual(toCents('19.99'), 1999);
    assert.strictEqual(toCents(19.99), 1999);
    assert.strictEqual(toCents(500), 500); // already cents if integer >= 100
  });

  test('OpenStore F-17.2: getSubtotalCents sums integer cents precisely across multi items', () => {
    const store = new OpenStoreCore({
      products: [
        { id: 'p1', priceCents: 1999 },
        { id: 'p2', priceCents: 2495 },
      ],
    });
    store.addItem('p1', 3); // 5997
    store.addItem('p2', 2); // 4990
    assert.strictEqual(store.getSubtotalCents(), 10987);
  });

  test('OpenStore F-17.3: getTaxCents computes tax on net subtotal without decimal drift', () => {
    const store = new OpenStoreCore({
      taxRate: 0.0825, // 8.25%
      products: [{ id: 'p1', priceCents: 10000 }], // $100.00
    });
    store.addItem('p1', 1);
    assert.strictEqual(store.getTaxCents(), 825); // $8.25
  });

  test('OpenStore F-17.4: getShippingCents applies flat shipping or free shipping threshold', () => {
    const store = new OpenStoreCore({
      shippingRules: { standardCents: 1000, freeThresholdCents: 5000 },
      products: [
        { id: 'p1', priceCents: 3000 },
        { id: 'p2', priceCents: 2500 },
      ],
    });
    store.addItem('p1', 1); // $30 net subtotal < $50 threshold
    assert.strictEqual(store.getShippingCents(), 1000);
    store.addItem('p2', 1); // $55 net subtotal >= $50 threshold
    assert.strictEqual(store.getShippingCents(), 0);
  });

  test('OpenStore F-17.5: getTotalCents produces exact sum of netSubtotal + tax + shipping', () => {
    const store = new OpenStoreCore({
      taxRate: 0.08,
      shippingRules: { standardCents: 500 },
      products: [{ id: 'p1', priceCents: 5000 }],
    });
    store.addItem('p1', 1);
    // Net subtotal: 5000, Tax (8%): 400, Shipping: 500 => Total: 5900
    assert.strictEqual(store.getTotalCents(), 5900);
  });

  // Feature 18: Coupon Discount System
  test('OpenStore F-18.1: CouponEngine calculates percentage discount correctly', () => {
    const engine = new CouponEngine([{ code: 'SAVE20', type: 'percent', value: 20 }]);
    const res = engine.validate('SAVE20', 10000); // 20% on 10000 = 2000
    assert.strictEqual(res.valid, true);
    assert.strictEqual(res.discountCents, 2000);
  });

  test('OpenStore F-18.2: CouponEngine calculates fixed amount discount correctly', () => {
    const engine = new CouponEngine([{ code: 'FLAT15', type: 'fixed', valueCents: 1500 }]);
    const res = engine.validate('FLAT15', 5000);
    assert.strictEqual(res.valid, true);
    assert.strictEqual(res.discountCents, 1500);
  });

  test('OpenStore F-18.3: CouponEngine rejects coupon when subtotal is below minSubtotal', () => {
    const engine = new CouponEngine([{ code: 'MIN100', type: 'fixed', valueCents: 2000, minSubtotalCents: 10000 }]);
    const res = engine.validate('MIN100', 8000); // 8000 < 10000
    assert.strictEqual(res.valid, false);
    assert.ok(res.reason.includes('Minimum order'));
  });

  test('OpenStore F-18.4: Dynamic revalidation drops coupon when item removal causes subtotal drop', () => {
    const store = new OpenStoreCore({
      coupons: [{ code: 'VIP50', type: 'fixed', valueCents: 1000, minSubtotalCents: 5000 }],
      products: [
        { id: 'p1', priceCents: 3000 },
        { id: 'p2', priceCents: 3000 },
      ],
    });
    store.addItem('p1', 1);
    store.addItem('p2', 1); // subtotal = 6000 >= 5000
    const applyRes = store.applyCoupon('VIP50');
    assert.strictEqual(applyRes.success, true);
    assert.strictEqual(store.getDiscountCents(), 1000);

    // Remove p2: subtotal drops to 3000 < 5000 minSubtotal
    store.removeItem('p2');
    assert.strictEqual(store.appliedCoupon, null);
    assert.strictEqual(store.getDiscountCents(), 0);
    assert.ok(store.lastCouponNotice.includes('removed'));
  });

  test('OpenStore F-18.5: Zero-floor clamping prevents discount from exceeding subtotal', () => {
    const store = new OpenStoreCore({
      coupons: [{ code: 'HUGE100', type: 'fixed', valueCents: 10000 }],
      products: [{ id: 'p1', priceCents: 2500 }],
    });
    store.addItem('p1', 1);
    store.applyCoupon('HUGE100');
    assert.strictEqual(store.getDiscountCents(), 2500);
    assert.strictEqual(store.getNetSubtotalCents(), 0);
    assert.strictEqual(store.getTotalCents(), 0);
  });

  // Feature 19: Zero-Commission Checkout
  test('OpenStore F-19.1: generateOrderReference creates unique formatted order ID', () => {
    const ref1 = generateOrderReference();
    const ref2 = generateOrderReference();
    assert.ok(ref1.startsWith('ORD-'));
    assert.notStrictEqual(ref1, ref2);
  });

  test('OpenStore F-19.2: generateWhatsAppOrderText itemizes lines and totals', () => {
    const store = new OpenStoreCore({
      products: [
        { id: 'p1', name: 'Hoodie', priceCents: 4500 },
        { id: 'p2', name: 'Cap', priceCents: 1500 },
      ],
    });
    store.addItem('p1', 1);
    store.addItem('p2', 2);
    const text = store.getWhatsAppOrderText({ name: 'Charlie', address: '123 Main St' });
    assert.ok(text.includes('*New Order'));
    assert.ok(text.includes('1x Hoodie'));
    assert.ok(text.includes('2x Cap'));
    assert.ok(text.includes('Total:'));
    assert.ok(text.includes('Charlie'));
    assert.ok(text.includes('123 Main St'));
  });

  test('OpenStore F-19.3: generateWhatsAppCheckoutUrl produces valid deep link URL', () => {
    const store = new OpenStoreCore({
      whatsapp: '+1-555-4321',
      products: [{ id: 'p1', name: 'Item', priceCents: 1000 }],
    });
    store.addItem('p1', 1);
    const url = store.getWhatsAppCheckoutUrl();
    assert.ok(url.startsWith('https://wa.me/15554321?text='));
  });

  test('OpenStore F-19.4: generateStripePayload builds valid Checkout Session line_items payload', () => {
    const store = new OpenStoreCore({
      currency: 'USD',
      products: [{ id: 'p1', name: 'Premium Theme', priceCents: 4900 }],
    });
    store.addItem('p1', 1);
    const payload = store.getStripePayload({ successUrl: 'https://site.com/ok', cancelUrl: 'https://site.com/cancel' });
    assert.strictEqual(payload.payment_method_types[0], 'card');
    assert.strictEqual(payload.mode, 'payment');
    assert.strictEqual(payload.line_items.length, 1);
    assert.strictEqual(payload.line_items[0].price_data.unit_amount, 4900);
    assert.strictEqual(payload.line_items[0].price_data.currency, 'usd');
  });

  test('OpenStore F-19.5: generateReceiptHtml renders printable HTML digital receipt', () => {
    const store = new OpenStoreCore({
      products: [{ id: 'p1', name: 'Coffee Beans', priceCents: 1800 }],
    });
    store.addItem('p1', 2);
    const html = store.generateReceiptHtml({ name: 'David' });
    assert.ok(html.includes('Official Purchase Receipt'));
    assert.ok(html.includes('Coffee Beans'));
    assert.ok(html.includes('David'));
    assert.ok(html.includes('window.print()'));
  });

  /* ==========================================================================
     MODULE 4: OPENEVENTS (<open-events>)
     ========================================================================== */

  // Feature 21: Real-Time Countdown
  test('OpenEvents F-21.1: Computes exact countdown units for upcoming event', () => {
    const event = new OpenEventsCore({
      startDateTime: new Date('2028-06-15T12:00:00Z'),
    });
    const now = new Date('2028-06-14T09:30:15Z'); // 1 day, 2 hours, 29 minutes, 45 seconds prior
    const countdown = event.getCountdown(now);
    assert.strictEqual(countdown.state, 'upcoming');
    assert.strictEqual(countdown.days, 1);
    assert.strictEqual(countdown.hours, 2);
    assert.strictEqual(countdown.minutes, 29);
    assert.strictEqual(countdown.seconds, 45);
    assert.strictEqual(countdown.isUpcoming, true);
  });

  test('OpenEvents F-21.2: Formats countdown string cleanly', () => {
    const event = new OpenEventsCore({
      startDateTime: new Date('2028-06-15T12:00:00Z'),
    });
    const now = new Date('2028-06-12T08:05:03Z'); // 3 days, 3 hours, 54 minutes, 57 seconds
    const countdown = event.getCountdown(now);
    assert.strictEqual(countdown.formatted, '3d 03h 54m 57s');
  });

  test('OpenEvents F-21.3: Event currently occurring transitions to live state', () => {
    const event = new OpenEventsCore({
      startDateTime: new Date('2028-06-15T10:00:00Z'),
      endDateTime: new Date('2028-06-15T16:00:00Z'),
    });
    const now = new Date('2028-06-15T12:00:00Z');
    const countdown = event.getCountdown(now);
    assert.strictEqual(countdown.state, 'live');
    assert.strictEqual(countdown.isLive, true);
    assert.strictEqual(countdown.isUpcoming, false);
    assert.strictEqual(countdown.isExpired, false);
  });

  test('OpenEvents F-21.4: Event in past transitions to expired state', () => {
    const event = new OpenEventsCore({
      startDateTime: new Date('2028-06-15T10:00:00Z'),
      endDateTime: new Date('2028-06-15T12:00:00Z'),
    });
    const now = new Date('2028-06-15T13:00:00Z');
    const countdown = event.getCountdown(now);
    assert.strictEqual(countdown.state, 'expired');
    assert.strictEqual(countdown.isExpired, true);
    assert.strictEqual(countdown.isLive, false);
  });

  test('OpenEvents F-21.5: Countdown calculation calculates monotonic difference without interval drift', () => {
    const event = new OpenEventsCore({
      startDateTime: new Date('2028-06-15T10:00:00Z'),
    });
    const t1 = new Date('2028-06-15T09:00:00Z');
    const t2 = new Date('2028-06-15T09:00:10Z');
    const cd1 = event.getCountdown(t1);
    const cd2 = event.getCountdown(t2);
    assert.strictEqual(cd1.totalSeconds - cd2.totalSeconds, 10);
  });

  // Feature 22: Multi-Tier Ticketing
  test('OpenEvents F-22.1: Normalizes ticket tiers and computes remaining capacity', () => {
    const event = new OpenEventsCore({
      tiers: [
        { id: 't1', name: 'Early Bird', priceCents: 2500, capacity: 50, soldCount: 10 },
        { id: 't2', name: 'VIP', priceCents: 10000, capacity: 20, soldCount: 20 },
      ],
    });
    const tiers = event.getTiers();
    assert.strictEqual(tiers[0].remaining, 40);
    assert.strictEqual(tiers[0].isSoldOut, false);
    assert.strictEqual(tiers[1].remaining, 0);
    assert.strictEqual(tiers[1].isSoldOut, true);
  });

  test('OpenEvents F-22.2: selectTier adds tickets and calculates totals', () => {
    const event = new OpenEventsCore({
      tiers: [{ id: 't1', priceCents: 3000, capacity: 100 }],
    });
    const res = event.selectTier('t1', 3);
    assert.strictEqual(res.success, true);
    assert.strictEqual(event.getTotalTicketCount(), 3);
    assert.strictEqual(event.getTotalCents(), 9000);
  });

  test('OpenEvents F-22.3: selectTier blocks selecting sold-out tier', () => {
    const event = new OpenEventsCore({
      tiers: [{ id: 't1', name: 'Sold Out Tier', priceCents: 2000, capacity: 10, soldCount: 10 }],
    });
    const res = event.selectTier('t1', 1);
    assert.strictEqual(res.success, false);
    assert.ok(res.reason.includes('sold out'));
  });

  test('OpenEvents F-22.4: selectTier enforces maxPerOrder limit', () => {
    const event = new OpenEventsCore({
      tiers: [{ id: 't1', name: 'General', priceCents: 2000, capacity: 100, maxPerOrder: 4 }],
    });
    const res = event.selectTier('t1', 5);
    assert.strictEqual(res.success, false);
    assert.ok(res.reason.includes('Maximum 4 tickets allowed'));
  });

  test('OpenEvents F-22.5: getTicketingState provides complete breakdown across multiple tiers', () => {
    const event = new OpenEventsCore({
      currency: 'USD',
      tiers: [
        { id: 't1', name: 'Tier 1', priceCents: 2000, capacity: 50 },
        { id: 't2', name: 'Tier 2', priceCents: 5000, capacity: 50 },
      ],
    });
    event.selectTier('t1', 2); // 4000
    event.selectTier('t2', 1); // 5000
    const state = event.getTicketingState();
    assert.strictEqual(state.totalCount, 3);
    assert.strictEqual(state.totalCents, 9000);
    assert.strictEqual(state.selectedTiers.length, 2);
  });

  // Feature 23: RSVP Registration Form
  test('OpenEvents F-23.1: validateRsvp enforces attendee name requirements', () => {
    const event = new OpenEventsCore();
    const res = event.validateRsvp({ name: '', email: 'test@example.com' });
    assert.strictEqual(res.valid, false);
    assert.ok(res.errors.name);
  });

  test('OpenEvents F-23.2: validateRsvp enforces email address formatting', () => {
    const event = new OpenEventsCore();
    const res = event.validateRsvp({ name: 'Sam', email: 'not-an-email' });
    assert.strictEqual(res.valid, false);
    assert.ok(res.errors.email);
  });

  test('OpenEvents F-23.3: validateRsvp requires ticket selection when tiers exist', () => {
    const event = new OpenEventsCore({
      tiers: [{ id: 't1', priceCents: 1000, capacity: 50 }],
    });
    // Zero tickets selected
    const res = event.validateRsvp({ name: 'Sam', email: 'sam@example.com' });
    assert.strictEqual(res.valid, false);
    assert.ok(res.errors.tickets);
  });

  test('OpenEvents F-23.4: submitRsvp decrements ticket capacity upon successful registration', () => {
    const event = new OpenEventsCore({
      tiers: [{ id: 't1', name: 'General', priceCents: 1000, capacity: 20, soldCount: 5 }],
    });
    event.selectTier('t1', 3);
    const res = event.submitRsvp({ name: 'Sam', email: 'sam@example.com' });
    assert.strictEqual(res.success, true);
    const tier = event.getTier('t1');
    assert.strictEqual(tier.soldCount, 8);
    assert.strictEqual(tier.remaining, 12);
  });

  test('OpenEvents F-23.5: submitRsvp records attendee pass in attendees log', () => {
    const event = new OpenEventsCore({
      tiers: [{ id: 't1', priceCents: 1000, capacity: 50 }],
    });
    event.selectTier('t1', 1);
    const res = event.submitRsvp({ name: 'Alice', email: 'alice@example.com' });
    assert.strictEqual(res.success, true);
    assert.strictEqual(event.attendees.length, 1);
    assert.strictEqual(event.attendees[0].attendee.name, 'Alice');
    assert.ok(res.pass.passId.startsWith('OPN-EVT-'));
  });

  // Feature 24: Calendar Integration
  test('OpenEvents F-24.1: getGoogleCalendarUrl generates one-click Google Calendar URL', () => {
    const event = new OpenEventsCore({
      title: 'Global Tech Summit',
      startDateTime: new Date('2028-09-20T10:00:00Z'),
      endDateTime: new Date('2028-09-20T18:00:00Z'),
      location: 'Convention Center, SF',
    });
    const url = new URL(event.getGoogleCalendarUrl());
    assert.strictEqual(url.searchParams.get('text'), 'Global Tech Summit');
    assert.strictEqual(url.searchParams.get('dates'), '20280920T100000Z/20280920T180000Z');
    assert.strictEqual(url.searchParams.get('location'), 'Convention Center, SF');
  });

  test('OpenEvents F-24.2: getIcsContent produces RFC 5545 VCALENDAR payload', () => {
    const event = new OpenEventsCore({
      title: 'Developer Meetup',
      startDateTime: new Date('2028-09-20T18:00:00Z'),
    });
    const ics = event.getIcsContent();
    assert.ok(ics.includes('BEGIN:VCALENDAR'));
    assert.ok(ics.includes('PRODID:-//OpenSuite//OpenEvents 1.0//EN'));
    assert.ok(ics.includes('SUMMARY:Developer Meetup'));
    assert.ok(ics.includes('END:VCALENDAR'));
  });

  test('OpenEvents F-24.3: Event .ics enforces strict CRLF line endings', () => {
    const event = new OpenEventsCore({ title: 'Workshop' });
    const ics = event.getIcsContent();
    const lines = ics.split('\r\n');
    assert.ok(lines.length > 5);
  });

  test('OpenEvents F-24.4: escapeIcsText properly escapes commas, semicolons, and backslashes in event ICS', () => {
    const escaped = escapeEventIcsText('Keynote: AI, Quantum; Cloud \\ Ops');
    assert.strictEqual(escaped, 'Keynote: AI\\, Quantum\\; Cloud \\\\ Ops');
  });

  test('OpenEvents F-24.5: foldIcsLine folds lines longer than 75 octets', () => {
    const line = 'LOCATION:San Francisco Marriott Marquis, 780 Mission Street, San Francisco, CA 94103, USA';
    const folded = foldEventIcsLine(line);
    assert.ok(folded.includes('\r\n '));
  });

  // Feature 25: Confirmation Pass Preview
  test('OpenEvents F-25.1: generatePassId produces formatted ticket ID', () => {
    const id = generatePassId();
    assert.ok(id.startsWith('OPN-EVT-'));
    assert.strictEqual(typeof id, 'string');
  });

  test('OpenEvents F-25.2: generateSvgBarcode renders valid SVG element with rect elements', () => {
    const svg = generateSvgBarcode('PASS-1234');
    assert.ok(svg.includes('<svg'));
    assert.ok(svg.includes('<rect'));
    assert.ok(svg.includes('PASS-1234'));
  });

  test('OpenEvents F-25.3: createAttendeePass builds structured attendee pass data model', () => {
    const pass = createAttendeePass(
      { title: 'TechCon', location: 'Hall A' },
      { name: 'Grace Hopper', email: 'grace@navy.mil' },
      [{ id: 'vip', name: 'VIP Pass', quantity: 2, priceCents: 15000 }]
    );
    assert.ok(pass.passId.startsWith('OPN-EVT-'));
    assert.strictEqual(pass.event.title, 'TechCon');
    assert.strictEqual(pass.attendee.name, 'Grace Hopper');
    assert.strictEqual(pass.totalCents, 30000);
    assert.ok(pass.barcodeSvg.includes('<svg'));
  });

  test('OpenEvents F-25.4: generatePassHtml renders printable pass template', () => {
    const pass = createAttendeePass(
      { title: 'AI Symposium', location: 'Virtual' },
      { name: 'Alan Turing', email: 'alan@turing.org' },
      [{ id: 'gen', name: 'General', quantity: 1, priceCents: 5000 }]
    );
    const html = generatePassHtml(pass, 'USD');
    assert.ok(html.includes('Verified Event Admission Pass'));
    assert.ok(html.includes('AI Symposium'));
    assert.ok(html.includes('Alan Turing'));
    assert.ok(html.includes('window.print()'));
  });

  test('OpenEvents F-25.5: Confirmation pass includes vector barcode for venue check-in', () => {
    const pass = createAttendeePass(
      { title: 'Concert' },
      { name: 'John Doe' },
      [{ id: 't1', name: 'Admission', quantity: 1, priceCents: 2000 }]
    );
    const html = generatePassHtml(pass);
    assert.ok(html.includes('Present this barcode at the venue check-in desk'));
    assert.ok(html.includes('<svg'));
  });

  /* ==========================================================================
     MODULE 5: OPENBLOG (<open-blog>)
     ========================================================================== */

  // Feature 27: Static Markdown Engine
  test('OpenBlog F-27.1: Ingests raw markdown string with YAML frontmatter', () => {
    const rawMd = `---
title: "Modern Web Architecture"
tags: [web, javascript]
author: "Zab"
date: "2028-01-10"
---
# Welcome
This is the article body.`;
    const blog = new OpenBlogCore();
    const post = blog.loadMarkdown(rawMd);
    assert.strictEqual(post.title, 'Modern Web Architecture');
    assert.deepStrictEqual(post.tags, ['web', 'javascript']);
    assert.strictEqual(post.author, 'Zab');
    assert.ok(post.html.includes('<h1 id="welcome">Welcome</h1>'));
  });

  test('OpenBlog F-27.2: Ingests array of post objects and normalizes models', () => {
    const blog = new OpenBlogCore({
      posts: [
        { id: 'p1', title: 'First Post', content: 'Hello world' },
        { id: 'p2', title: 'Second Post', content: 'Another article', tags: 'tech, web' },
      ],
    });
    assert.strictEqual(blog.posts.length, 2);
    assert.deepStrictEqual(blog.getPost('p2').tags, ['tech', 'web']);
  });

  test('OpenBlog F-27.3: Ingests JSON manifest format', () => {
    const jsonStr = JSON.stringify({
      posts: [
        { id: 'm1', title: 'Manifest Post 1', content: 'Body 1' },
        { id: 'm2', title: 'Manifest Post 2', content: 'Body 2' },
      ],
    });
    const blog = new OpenBlogCore();
    blog.loadManifest(jsonStr);
    assert.strictEqual(blog.posts.length, 2);
    assert.strictEqual(blog.getPost('m1').title, 'Manifest Post 1');
  });

  test('OpenBlog F-27.4: getPost finds post by ID or slug case-insensitively', () => {
    const blog = new OpenBlogCore({
      posts: [{ id: 'post-101', slug: 'my-first-post', title: 'My First Post', content: 'Text' }],
    });
    assert.ok(blog.getPost('post-101'));
    assert.ok(blog.getPost('my-first-post'));
    assert.ok(blog.getPost('MY-FIRST-POST'));
    assert.strictEqual(blog.getPost('unknown'), null);
  });

  test('OpenBlog F-27.5: openPost and backToFeed manage active article view state', () => {
    const blog = new OpenBlogCore({
      posts: [{ id: 'p1', title: 'Article' }],
    });
    assert.strictEqual(blog.getActivePost(), null);
    const openRes = blog.openPost('p1');
    assert.strictEqual(openRes, true);
    assert.strictEqual(blog.getActivePost().id, 'p1');
    blog.backToFeed();
    assert.strictEqual(blog.getActivePost(), null);
  });

  // Feature 28: Zero-Dep GFM Markdown Parser
  test('OpenBlog F-28.1: Headers H1-H6 are parsed with slugified anchor IDs', () => {
    const md = `# Getting Started with OpenSuite\n## Core Principles\n### Deep Dive 101`;
    const html = parseMarkdown(md);
    assert.ok(html.includes('<h1 id="getting-started-with-opensuite">Getting Started with OpenSuite</h1>'));
    assert.ok(html.includes('<h2 id="core-principles">Core Principles</h2>'));
    assert.ok(html.includes('<h3 id="deep-dive-101">Deep Dive 101</h3>'));
  });

  test('OpenBlog F-28.2: Inline styling (bold, italic, del, mark, inline code)', () => {
    const md = `**Bold** and *Italic* and ~~Deleted~~ and ==Marked== and \`code_snippet\``;
    const html = parseMarkdown(md);
    assert.ok(html.includes('<strong>Bold</strong>'));
    assert.ok(html.includes('<em>Italic</em>'));
    assert.ok(html.includes('<del>Deleted</del>'));
    assert.ok(html.includes('<mark>Marked</mark>'));
    assert.ok(html.includes('<code>code_snippet</code>'));
  });

  test('OpenBlog F-28.3: Blockquotes and nested blockquotes', () => {
    const md = `> This is a quote\n> Second line of quote`;
    const html = parseMarkdown(md);
    assert.ok(html.includes('<blockquote>'));
    assert.ok(html.includes('This is a quote'));
    assert.ok(html.includes('</blockquote>'));
  });

  test('OpenBlog F-28.4: GFM Tables with alignments and cells', () => {
    const md = `| Item | Price | Qty |\n| :--- | :---: | ---: |\n| Shoes | $50 | 2 |`;
    const html = parseMarkdown(md);
    assert.ok(html.includes('<table'));
    assert.ok(html.includes('<th style="text-align: left">Item</th>'));
    assert.ok(html.includes('<th style="text-align: center">Price</th>'));
    assert.ok(html.includes('<th style="text-align: right">Qty</th>'));
    assert.ok(html.includes('<td>Shoes</td>'));
  });

  test('OpenBlog F-28.5: Fenced code blocks with language badge and copy button trigger', () => {
    const md = '```javascript\nconst hello = "world";\n```';
    const html = parseMarkdown(md);
    assert.ok(html.includes('class="open-blog-code"'));
    assert.ok(html.includes('javascript'));
    assert.ok(html.includes('copy-code-btn'));
    assert.ok(html.includes('<code class="language-javascript">const hello = &quot;world&quot;;</code>'));
  });

  // Feature 29: XSS Sanitization
  test('OpenBlog F-29.1: Raw script tags are stripped completely', () => {
    const malicious = `Hello <script>alert('XSS')</script> World`;
    const clean = sanitizeHtml(malicious);
    assert.strictEqual(clean, 'Hello  World');
  });

  test('OpenBlog F-29.2: Inline event handler attributes (onerror, onload, onclick) are stripped', () => {
    const malicious = `<img src="nonexistent.png" onerror="alert('pwned')" onload="steal()" />`;
    const clean = sanitizeHtml(malicious);
    assert.ok(!clean.includes('onerror'));
    assert.ok(!clean.includes('onload'));
  });

  test('OpenBlog F-29.3: Dangerous tags (iframe, object, embed, meta) are stripped', () => {
    const malicious = `<iframe src="https://evil.com"></iframe><embed src="malware.swf">`;
    const clean = sanitizeHtml(malicious);
    assert.strictEqual(clean, '');
  });

  test('OpenBlog F-29.4: Malicious URL schemes (javascript:, vbscript:, data:text/html) are neutralized', () => {
    assert.strictEqual(sanitizeUrl('javascript:alert(1)'), '#');
    assert.strictEqual(sanitizeUrl('JAVASCRIPT:void(0)'), '#');
    assert.strictEqual(sanitizeUrl('data:text/html;base64,PHNjcmlwdD4='), '#');
    assert.strictEqual(sanitizeUrl('https://valid.org/path'), 'https://valid.org/path');
  });

  test('OpenBlog F-29.5: parseMarkdown with allowHtml=false automatically invokes sanitizeHtml', () => {
    const input = `Click here <script>steal()</script> [Link](javascript:alert(1))`;
    const output = parseMarkdown(input, { allowHtml: false });
    assert.ok(!output.includes('<script>'));
    assert.ok(!output.includes('javascript:'));
  });

  // Feature 30: Client-Side Live Search
  test('OpenBlog F-30.1: Multi-token search enforces AND matching across all tokens', () => {
    const blog = new OpenBlogCore({
      posts: [
        { id: '1', title: 'React Hooks Tutorial', content: 'Modern state management in frontend' },
        { id: '2', title: 'Vue Composition API', content: 'State management and reactivity' },
      ],
    });
    const results = blog.search('react state');
    assert.strictEqual(results.length, 1);
    assert.strictEqual(results[0].id, '1');
  });

  test('OpenBlog F-30.2: Weighted scoring prioritizes title matches over content matches', () => {
    const blog = new OpenBlogCore({
      posts: [
        { id: '1', title: 'Post about Architecture', content: 'Mentions python briefly' },
        { id: '2', title: 'Python Web Frameworks', content: 'Deep dive into web' },
      ],
    });
    const results = blog.search('python');
    assert.strictEqual(results.length, 2);
    assert.strictEqual(results[0].id, '2'); // Title match has higher score
  });

  test('OpenBlog F-30.3: Search results include <mark> tags wrapping matched tokens', () => {
    const blog = new OpenBlogCore({
      posts: [{ id: '1', title: 'Building Scalable Microservices', summary: 'Microservices in production' }],
    });
    const results = blog.search('scalable');
    assert.ok(results[0]._titleHighlight.includes('<mark class="open-blog-highlight">Scalable</mark>'));
  });

  test('OpenBlog F-30.4: Case-insensitive search query matching', () => {
    const blog = new OpenBlogCore({
      posts: [{ id: '1', title: 'PostgreSQL Index Tuning' }],
    });
    assert.strictEqual(blog.search('postgresql').length, 1);
    assert.strictEqual(blog.search('POSTGRESQL').length, 1);
    assert.strictEqual(blog.search('Index').length, 1);
  });

  test('OpenBlog F-30.5: Empty search query returns all posts with score 0 and clean highlights', () => {
    const blog = new OpenBlogCore({
      posts: [{ id: '1', title: 'Post 1' }, { id: '2', title: 'Post 2' }],
    });
    const results = blog.search('');
    assert.strictEqual(results.length, 2);
    assert.strictEqual(results[0]._score, 0);
  });

  // Feature 31: Tag Filtering System
  test('OpenBlog F-31.1: getTags compiles dynamic frequency map across posts', () => {
    const blog = new OpenBlogCore({
      posts: [
        { id: '1', tags: ['javascript', 'performance'] },
        { id: '2', tags: ['javascript', 'node'] },
        { id: '3', tags: ['python'] },
      ],
    });
    const tags = blog.getTags();
    assert.strictEqual(tags[0].name, 'all');
    assert.strictEqual(tags[0].count, 3);
    const jsTag = tags.find(t => t.name === 'javascript');
    assert.strictEqual(jsTag.count, 2);
  });

  test('OpenBlog F-31.2: Tags are sorted by post count descending then alphabetically', () => {
    const blog = new OpenBlogCore({
      posts: [
        { id: '1', tags: ['css', 'html'] },
        { id: '2', tags: ['css', 'javascript'] },
        { id: '3', tags: ['css'] },
      ],
    });
    const tags = blog.getTags();
    // Index 0: all (3), Index 1: css (3), Remaining: html (1) & javascript (1) alphabetically
    assert.strictEqual(tags[1].name, 'css');
    assert.strictEqual(tags[1].count, 3);
  });

  test('OpenBlog F-31.3: filterPosts filters posts by specific tag', () => {
    const blog = new OpenBlogCore({
      posts: [
        { id: '1', title: 'JS Tips', tags: ['javascript'] },
        { id: '2', title: 'CSS Layouts', tags: ['css'] },
      ],
    });
    const res = blog.filterPosts({ tag: 'javascript' });
    assert.strictEqual(res.posts.length, 1);
    assert.strictEqual(res.posts[0].id, '1');
  });

  test('OpenBlog F-31.4: Tag label formatting capitalizes common tech abbreviations', () => {
    assert.strictEqual(formatTagLabel('all'), 'All Posts');
    assert.strictEqual(formatTagLabel('seo'), 'SEO');
    assert.strictEqual(formatTagLabel('ai'), 'AI');
    assert.strictEqual(formatTagLabel('web-development'), 'Web Development');
  });

  test('OpenBlog F-31.5: Filtering by non-existent tag returns empty posts array', () => {
    const blog = new OpenBlogCore({
      posts: [{ id: '1', tags: ['web'] }],
    });
    const res = blog.filterPosts({ tag: 'non-existent' });
    assert.strictEqual(res.posts.length, 0);
    assert.strictEqual(res.total, 0);
  });

  // Feature 32: Reading Time Calculation
  test('OpenBlog F-32.1: Calculates reading time using standard 200 WPM formula', () => {
    // 400 words = 2 minutes read
    const text = new Array(400).fill('word').join(' ');
    const res = calculateReadingTime(text, 200);
    assert.strictEqual(res.words, 400);
    assert.strictEqual(res.minutes, 2);
    assert.strictEqual(res.text, '2 min read');
  });

  test('OpenBlog F-32.2: Strips markdown syntax and code blocks before calculating word count', () => {
    const md = `# Title\n\`\`\`js\nconst longCode = "do not count code words as reading content";\n\`\`\`\nThis is a standard sentence.`;
    const res = calculateReadingTime(md);
    // Plain text should only contain: "Title This is a standard sentence." (6 words)
    assert.strictEqual(res.words, 6);
  });

  test('OpenBlog F-32.3: Very short texts return minimum of 1 min read', () => {
    const res = calculateReadingTime('Short phrase');
    assert.strictEqual(res.words, 2);
    assert.strictEqual(res.minutes, 1);
    assert.strictEqual(res.text, '1 min read');
  });

  test('OpenBlog F-32.4: Empty or non-string inputs safely return 0 words and 1 min read', () => {
    assert.strictEqual(calculateReadingTime('').text, '1 min read');
    assert.strictEqual(calculateReadingTime(null).words, 0);
    assert.strictEqual(calculateReadingTime(undefined).minutes, 1);
  });

  test('OpenBlog F-32.5: Custom WPM reading speed parameter support', () => {
    const text = new Array(300).fill('word').join(' ');
    const resFast = calculateReadingTime(text, 300); // 1 min at 300 wpm
    assert.strictEqual(resFast.minutes, 1);
    const resSlow = calculateReadingTime(text, 100); // 3 min at 100 wpm
    assert.strictEqual(resSlow.minutes, 3);
  });

  // Feature 33: Share Triggers
  test('OpenBlog F-33.1: getShareUrl creates valid share URL with slug query parameter', () => {
    const post = { id: 'p1', slug: 'awesome-post' };
    const url = getShareUrl(post, 'https://mysite.com/blog');
    assert.strictEqual(url, 'https://mysite.com/blog?post=awesome-post');
  });

  test('OpenBlog F-33.2: getSocialShareLinks generates Twitter/X, LinkedIn, Facebook, and WhatsApp links', () => {
    const post = { title: 'Great Article', summary: 'Check this out' };
    const links = getSocialShareLinks(post, 'https://site.com/post');
    assert.ok(links.twitter.includes('twitter.com/intent/tweet'));
    assert.ok(links.linkedin.includes('linkedin.com/sharing/share-offsite'));
    assert.ok(links.facebook.includes('facebook.com/sharer/sharer.php'));
    assert.ok(links.whatsapp.includes('api.whatsapp.com/send'));
  });

  test('OpenBlog F-33.3: Social share links properly URI encode title and URL', () => {
    const post = { title: 'A & B: 100% Success!' };
    const links = getSocialShareLinks(post, 'https://site.com/p?id=1&ref=tw');
    assert.ok(links.twitter.includes(encodeURIComponent('A & B: 100% Success!')));
    assert.ok(links.twitter.includes(encodeURIComponent('https://site.com/p?id=1&ref=tw')));
  });

  await testAsync('OpenBlog F-33.4: copyToClipboard executes safely in headless environment without crashing', async () => {
    const success = await copyToClipboard('https://test.com');
    assert.strictEqual(typeof success, 'boolean');
  });

  await testAsync('OpenBlog F-33.5: sharePost returns success and platform object', async () => {
    const post = { id: '1', title: 'Post' };
    const res = await sharePost(post, 'copy', { baseUrl: 'https://site.com' });
    assert.strictEqual(res.platform, 'copy');
    assert.strictEqual(typeof res.success, 'boolean');
  });

  stats.duration = Date.now() - stats.startTime;

  console.log(`\n\x1b[1mTier 1 Execution Summary:\x1b[0m`);
  console.log(`  Total:  \x1b[1m${stats.total}\x1b[0m`);
  console.log(`  Passed: \x1b[32m\x1b[1m${stats.passed}\x1b[0m`);
  console.log(`  Failed: \x1b[31m\x1b[1m${stats.failed}\x1b[0m`);
  console.log(`  Time:   ${stats.duration}ms\n`);

  return stats;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runTier1().then(res => {
    process.exit(res.failed > 0 ? 1 : 0);
  });
}
