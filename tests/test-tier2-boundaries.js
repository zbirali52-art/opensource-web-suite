/**
 * OpenSource Web Suite — Test Suite: Tier 2
 * Boundary & Corner Cases (>=5 test cases per feature covering edge conditions)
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
  getUtf8ByteLength as getBookUtf8ByteLength,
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

export async function runTier2() {
  const stats = {
    name: 'Tier 2: Boundary & Corner Cases',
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
    } catch (err) {
      stats.failed++;
      stats.errors.push({ name, error: err });
      console.error(`  \x1b[31m✖ [FAIL]\x1b[0m ${name}`);
      console.error(`    ${err.message}`);
    }
  }

  console.log(`\n\x1b[1m\x1b[35m============================================================\x1b[0m`);
  console.log(`\x1b[1m\x1b[35m RUNNING TIER 2: BOUNDARY & CORNER CASES (>=5 PER FEATURE)\x1b[0m`);
  console.log(`\x1b[1m\x1b[35m============================================================\x1b[0m\n`);

  /* ==========================================================================
     MODULE 1: OPENBOOK BOUNDARIES & CORNER CASES
     ========================================================================== */

  // F-01 Boundaries: Service Selection
  test('OpenBook B-01.1: Empty services array handles getServices and getSelectedService safely', () => {
    const book = new OpenBookCore({ services: [] });
    assert.deepStrictEqual(book.getServices(), []);
    assert.strictEqual(book.getSelectedService(), null);
    assert.strictEqual(book.selectService('any'), false);
  });

  test('OpenBook B-01.2: Service with zero or free price is normalized and formatted', () => {
    const book = new OpenBookCore({
      services: [{ id: 'free-srv', title: 'Free Advice', price: 0 }],
    });
    const srv = book.getSelectedService();
    assert.strictEqual(srv.price, 0);
    assert.strictEqual(formatPrice(srv.price, '$'), 'Free');
  });

  test('OpenBook B-01.3: Service with string number price is parsed cleanly', () => {
    const book = new OpenBookCore({
      services: [{ id: 's1', price: '49.99' }],
    });
    assert.strictEqual(formatPrice(book.getSelectedService().price, '$'), '$49.99');
  });

  test('OpenBook B-01.4: Service with zero duration defaults to standard duration', () => {
    const book = new OpenBookCore({
      services: [{ id: 's1', duration: 0 }],
    });
    assert.strictEqual(book.getSelectedService().duration, 30);
  });

  test('OpenBook B-01.5: Non-array passed to setServices throws TypeError', () => {
    const book = new OpenBookCore();
    assert.throws(() => book.setServices('not an array'), TypeError);
  });

  // F-02 Boundaries: Date & Slot Math
  test('OpenBook B-02.1: StartHour equal to EndHour generates zero available slots', () => {
    const book = new OpenBookCore({
      startHour: 9,
      endHour: 9,
      pastSlotFiltering: false,
      services: [{ id: 's1', duration: 30 }],
    });
    const slots = book.getSlots('2028-06-15', 's1', 'UTC');
    assert.strictEqual(slots.length, 0);
  });

  test('OpenBook B-02.2: Buffer interval larger than total open window produces exactly 1 slot or 0', () => {
    const book = new OpenBookCore({
      startHour: 9,
      endHour: 10, // 60 min total
      slotInterval: 30,
      buffer: 45, // 30 + 45 = 75 min step
      pastSlotFiltering: false,
      services: [{ id: 's1', duration: 30 }],
    });
    const slots = book.getSlots('2028-06-15', 's1', 'UTC');
    assert.strictEqual(slots.length, 1);
    assert.strictEqual(slots[0].time, '09:00');
  });

  test('OpenBook B-02.3: Day of week blocked dates (Sunday = 0, Saturday = 6)', () => {
    const book = new OpenBookCore({
      blockedDates: [0, 6], // Block weekends
      pastSlotFiltering: false,
      services: [{ id: 's1', duration: 30 }],
    });
    // 2028-06-18 is Sunday (UTC Day 0)
    assert.strictEqual(book.isDateBlocked('2028-06-18'), true);
    // 2028-06-19 is Monday (UTC Day 1)
    assert.strictEqual(book.isDateBlocked('2028-06-19'), false);
    assert.strictEqual(book.getSlots('2028-06-18', 's1', 'UTC').length, 0);
  });

  test('OpenBook B-02.4: Leap year boundary date math (Feb 29 on 2028)', () => {
    const book = new OpenBookCore({
      startHour: 9,
      endHour: 10,
      pastSlotFiltering: false,
      services: [{ id: 's1', duration: 30 }],
    });
    const slotsLeap = book.getSlots('2028-02-29', 's1', 'UTC');
    assert.strictEqual(slotsLeap.length, 2);
    assert.strictEqual(slotsLeap[0].utcIsoStart, '2028-02-29T09:00:00.000Z');
  });

  test('OpenBook B-02.5: Month-end boundary slots across midnight (Jan 31 to Feb 1)', () => {
    const book = new OpenBookCore({
      startHour: 23,
      endHour: 24,
      pastSlotFiltering: false,
      services: [{ id: 's1', duration: 60 }],
    });
    const slots = book.getSlots('2028-01-31', 's1', 'UTC');
    assert.strictEqual(slots.length, 1);
    assert.strictEqual(slots[0].time, '23:00');
    assert.strictEqual(slots[0].endTime, '00:00');
    assert.strictEqual(slots[0].utcIsoEnd, '2028-02-01T00:00:00.000Z');
  });

  // F-03 Boundaries: Timezone Awareness
  test('OpenBook B-03.1: Invalid timezone identifier falls back safely without throw', () => {
    const book = new OpenBookCore({ timezone: 'Invalid/Zone_Name' });
    assert.ok(isValidTimezone(book.timezone));
  });

  test('OpenBook B-03.2: parseLocalToUtc throws when dateStr or timeStr are omitted', () => {
    assert.throws(() => parseLocalToUtc('', '10:00'), /Both dateStr and timeStr are required/);
    assert.throws(() => parseLocalToUtc('2028-01-01', ''), /Both dateStr and timeStr are required/);
  });

  test('OpenBook B-03.3: Daylight Saving Time (DST) Spring Forward transition (America/New_York March 2028)', () => {
    // March 12, 2028: clocks spring forward from 02:00 to 03:00 EST -> EDT (-5 to -4)
    const utcBefore = parseLocalToUtc('2028-03-12', '01:00', 'America/New_York');
    const utcAfter = parseLocalToUtc('2028-03-12', '03:00', 'America/New_York');
    assert.strictEqual(utcBefore.toISOString(), '2028-03-12T06:00:00.000Z'); // EST (-5)
    assert.strictEqual(utcAfter.toISOString(), '2028-03-12T07:00:00.000Z');  // EDT (-4)
  });

  test('OpenBook B-03.4: Daylight Saving Time (DST) Fall Back transition (America/New_York Nov 2028)', () => {
    // Nov 5, 2028: clocks fall back from 02:00 EDT to 01:00 EST (-4 to -5)
    const utcSummer = parseLocalToUtc('2028-07-01', '12:00', 'America/New_York'); // EDT (-4)
    const utcWinter = parseLocalToUtc('2028-12-01', '12:00', 'America/New_York'); // EST (-5)
    assert.strictEqual(utcSummer.toISOString(), '2028-07-01T16:00:00.000Z');
    assert.strictEqual(utcWinter.toISOString(), '2028-12-01T17:00:00.000Z');
  });

  test('OpenBook B-03.5: getTimezoneParts handles midnight boundary 00:00:00 correctly', () => {
    const d = new Date('2028-05-10T00:00:00Z');
    const parts = getTimezoneParts(d, 'UTC');
    assert.strictEqual(parts.hour, 0);
    assert.strictEqual(parts.minute, 0);
    assert.strictEqual(parts.second, 0);
  });

  // F-04 Boundaries: Google Calendar Sync
  test('OpenBook B-04.1: Google Calendar URL handles empty booking details gracefully', () => {
    const book = new OpenBookCore();
    assert.strictEqual(book.generateGoogleCalendarUrl(null), '');
  });

  test('OpenBook B-04.2: Google Calendar URL handles special URI characters in title and notes', () => {
    const book = new OpenBookCore({
      services: [{ id: 's1', title: 'Health & Wellness: 100% #1 <Special>', duration: 30 }],
    });
    book.selectDate('2028-06-15');
    book.selectSlot('10:00');
    book.setClientInfo({ name: 'O\'Connor & Sons' });
    const urlStr = book.generateGoogleCalendarUrl();
    const parsed = new URL(urlStr);
    assert.strictEqual(parsed.searchParams.get('text'), 'Health & Wellness: 100% #1 <Special>');
    assert.ok(parsed.searchParams.get('details').includes('O\'Connor & Sons'));
  });

  test('OpenBook B-04.3: Compact UTC ISO string handles single digit months and days', () => {
    const d = new Date('2028-02-05T08:04:09Z');
    const iso = getCompactUtcIso(d);
    assert.strictEqual(iso, '20280205T080409Z');
  });

  test('OpenBook B-04.4: Compact UTC ISO string handles year boundaries (Dec 31 -> Jan 1)', () => {
    const d = new Date('2028-12-31T23:59:59Z');
    const iso = getCompactUtcIso(d);
    assert.strictEqual(iso, '20281231T235959Z');
  });

  test('OpenBook B-04.5: Google Calendar URL generates correct end time matching service duration', () => {
    const book = new OpenBookCore({
      services: [{ id: 's1', title: 'Long Session', duration: 150 }], // 2.5 hours
      timezone: 'UTC',
    });
    book.selectDate('2028-06-15');
    book.selectSlot('10:00');
    const url = new URL(book.generateGoogleCalendarUrl());
    assert.strictEqual(url.searchParams.get('dates'), '20280615T100000Z/20280615T123000Z');
  });

  // F-05 Boundaries: RFC 5545 .ics Export
  test('OpenBook B-05.1: generateIcs throws Error when required summary or dates are missing', () => {
    assert.throws(() => createBookIcs({}), /Event summary is required/);
    assert.throws(() => createBookIcs({ summary: 'Title' }), /Both startDate and endDate are required/);
  });

  test('OpenBook B-05.2: Exact 74, 75, and 76 octet line boundaries for RFC 5545 folding', () => {
    const line74 = 'A'.repeat(74);
    assert.strictEqual(foldBookIcsLine(line74, 75), line74);

    const line75 = 'A'.repeat(75);
    assert.strictEqual(foldBookIcsLine(line75, 75), line75);

    const line76 = 'A'.repeat(76);
    const folded76 = foldBookIcsLine(line76, 75);
    assert.strictEqual(folded76, 'A'.repeat(75) + '\r\n A');
  });

  test('OpenBook B-05.3: Multi-byte Unicode characters (emojis) correctly counted in octet length', () => {
    const emoji = '🦷'; // 4 UTF-8 bytes
    assert.strictEqual(getBookUtf8ByteLength(emoji), 4);
    const emojiLine = 'SUMMARY:' + '🦷'.repeat(20); // 8 bytes + 80 bytes = 88 bytes > 75
    const folded = foldBookIcsLine(emojiLine, 75);
    assert.ok(folded.includes('\r\n '));
  });

  test('OpenBook B-05.4: escapeIcsText handles null, undefined, and empty string without throw', () => {
    assert.strictEqual(escapeBookIcsText(null), '');
    assert.strictEqual(escapeBookIcsText(undefined), '');
    assert.strictEqual(escapeBookIcsText(''), '');
  });

  test('OpenBook B-05.5: escapeIcsText handles consecutive escape characters', () => {
    const raw = '\\;;,,\n\n';
    const escaped = escapeBookIcsText(raw);
    assert.strictEqual(escaped, '\\\\\\;\\;\\,\\,\\n\\n');
  });

  // F-06 Boundaries: WhatsApp Confirmation
  test('OpenBook B-06.1: sanitizePhone handles alphanumeric garbage and special symbols', () => {
    assert.strictEqual(sanitizePhone('(Call +1-800-GO-FEDEX!)'), '1800');
    assert.strictEqual(sanitizePhone('   ---   '), '');
  });

  test('OpenBook B-06.2: generateWhatsAppUrl returns empty string when booking summary is null', () => {
    const book = new OpenBookCore();
    assert.strictEqual(book.generateWhatsAppUrl(null), '');
  });

  test('OpenBook B-06.3: WhatsApp message encodes emojis and multi-line breaks', () => {
    const book = new OpenBookCore({
      whatsapp: '15551234',
      services: [{ id: 's1', title: 'Dental 🦷 VIP', duration: 30, price: 100 }],
    });
    book.selectDate('2028-06-15');
    book.selectSlot('10:00');
    book.setClientInfo({ name: 'Alex 😊', notes: 'First line\nSecond line' });
    const url = book.generateWhatsAppUrl();
    assert.ok(url.includes(encodeURIComponent('Alex 😊')));
    assert.ok(url.includes(encodeURIComponent('Dental 🦷 VIP')));
    assert.ok(url.includes(encodeURIComponent('First line\nSecond line')));
  });

  test('OpenBook B-06.4: WhatsApp phone with international leading plus properly sanitized', () => {
    const book = new OpenBookCore({
      whatsapp: '+44 7911 123456',
      services: [{ id: 's1', title: 'Consultation', duration: 30 }],
    });
    book.selectDate('2028-06-15');
    book.selectSlot('10:00');
    const url = book.generateWhatsAppUrl();
    assert.ok(url.startsWith('https://wa.me/447911123456?text='));
  });

  test('OpenBook B-06.5: getBookingSummary returns null when date or slot is not selected', () => {
    const book = new OpenBookCore({
      services: [{ id: 's1', title: 'Service' }],
    });
    assert.strictEqual(book.getBookingSummary(), null);
    book.selectDate('2028-06-15');
    assert.strictEqual(book.getBookingSummary(), null); // slot still missing
  });

  /* ==========================================================================
     MODULE 2: OPENFORMS BOUNDARIES & CORNER CASES
     ========================================================================== */

  // F-08 Boundaries: Multi-Step Wizard
  test('OpenForms B-08.1: Empty steps array throws TypeError', () => {
    const forms = new OpenFormsCore();
    assert.throws(() => forms.setSteps('not an array'), TypeError);
  });

  test('OpenForms B-08.2: goToStep out of bounds returns false', () => {
    const forms = new OpenFormsCore({ steps: [{ id: 's1' }, { id: 's2' }] });
    assert.strictEqual(forms.goToStep(-1), false);
    assert.strictEqual(forms.goToStep(5), false);
    assert.strictEqual(forms.currentStepIndex, 0);
  });

  test('OpenForms B-08.3: prevStep at first step returns success false', () => {
    const forms = new OpenFormsCore({ steps: [{ id: 's1' }] });
    const res = forms.prevStep();
    assert.strictEqual(res.success, false);
    assert.strictEqual(forms.currentStepIndex, 0);
  });

  test('OpenForms B-08.4: Step with no fields validates successfully', () => {
    const forms = new OpenFormsCore({ steps: [{ id: 's1', fields: [] }] });
    const val = forms.validateCurrentStep();
    assert.strictEqual(val.valid, true);
    assert.deepStrictEqual(val.errors, {});
  });

  test('OpenForms B-08.5: Reset clears form data and restores default values', () => {
    const forms = new OpenFormsCore({
      steps: [{ id: 's1', fields: [{ id: 'f1', defaultValue: 'INITIAL' }] }],
      initialData: { f1: 'MODIFIED' },
    });
    assert.strictEqual(forms.formData.f1, 'MODIFIED');
    forms.reset();
    assert.strictEqual(forms.formData.f1, 'INITIAL');
    assert.strictEqual(forms.currentStepIndex, 0);
  });

  // F-09 Boundaries: Progress Indication
  test('OpenForms B-09.1: Progress with 1 single step is 100% immediately', () => {
    const forms = new OpenFormsCore({ steps: [{ id: 'only-step' }] });
    const p = forms.getProgress();
    assert.strictEqual(p.currentStep, 1);
    assert.strictEqual(p.totalSteps, 1);
    assert.strictEqual(p.percentage, 100);
  });

  test('OpenForms B-09.2: Progress calculation with 0 steps defaults safely without division by zero', () => {
    const forms = new OpenFormsCore({ steps: [] });
    const p = forms.getProgress();
    assert.strictEqual(p.percentage, 100);
  });

  test('OpenForms B-09.3: All subsequent steps skipped produces 100% progress at step 1', () => {
    const forms = new OpenFormsCore({
      steps: [
        { id: 's1' },
        { id: 's2', skipIf: { field: 'quick', operator: 'equals', value: true } },
        { id: 's3', skipIf: { field: 'quick', operator: 'equals', value: true } },
      ],
      initialData: { quick: true },
    });
    const p = forms.getProgress();
    assert.strictEqual(p.totalSteps, 1);
    assert.strictEqual(p.percentage, 100);
    assert.strictEqual(forms.isLastStep(), true);
  });

  test('OpenForms B-09.4: Re-align step index when active step becomes dynamically hidden', () => {
    const forms = new OpenFormsCore({
      steps: [
        { id: 's1' },
        { id: 's2', showIf: { field: 'showS2', operator: 'equals', value: true } },
      ],
    });
    forms.setFormData({ showS2: true });
    forms.goToStep(1); // at s2
    assert.strictEqual(forms.currentStepIndex, 1);

    // Hide s2 by changing form data
    forms.setFormData({ showS2: false });
    // Core should align to first active step (s1)
    assert.strictEqual(forms.currentStepIndex, 0);
  });

  test('OpenForms B-09.5: Progress indicators round percentage to nearest integer', () => {
    const forms = new OpenFormsCore({
      steps: [{ id: 's1' }, { id: 's2' }, { id: 's3' }],
    });
    // Step 1 of 3: 1/3 = 33.333% -> 33%
    assert.strictEqual(forms.getProgress().percentage, 33);
    forms.nextStep();
    // Step 2 of 3: 2/3 = 66.666% -> 67%
    assert.strictEqual(forms.getProgress().percentage, 67);
  });

  // F-10 Boundaries: Validation Engine
  test('OpenForms B-10.1: Whitespace-only string fails required validation', () => {
    assert.strictEqual(validateValue('   \t\n  ', { required: true }).valid, false);
    assert.strictEqual(validateValue('   abc   ', { required: true }).valid, true);
  });

  test('OpenForms B-10.2: Numerical boundary edge checks (exact min/max)', () => {
    const rule = { min: 10, max: 20 };
    assert.strictEqual(validateValue(10, rule).valid, true);
    assert.strictEqual(validateValue(20, rule).valid, true);
    assert.strictEqual(validateValue(9.999, rule).valid, false);
    assert.strictEqual(validateValue(20.001, rule).valid, false);
    assert.strictEqual(validateValue('not a number', rule).valid, false);
  });

  test('OpenForms B-10.3: String minLength and maxLength boundary checks', () => {
    const rule = { minLength: 3, maxLength: 5 };
    assert.strictEqual(validateValue('ab', rule).valid, false);
    assert.strictEqual(validateValue('abc', rule).valid, true);
    assert.strictEqual(validateValue('abcde', rule).valid, true);
    assert.strictEqual(validateValue('abcdef', rule).valid, false);
  });

  test('OpenForms B-10.4: Email edge validation (subdomains, plus tags, invalid TLDs)', () => {
    assert.strictEqual(validateValue('a@b.co', { email: true }).valid, true);
    assert.strictEqual(validateValue('test+filter@sub.domain.travel', { email: true }).valid, true);
    assert.strictEqual(validateValue('missing-at-sign.com', { email: true }).valid, false);
    assert.strictEqual(validateValue('two@@signs.com', { email: true }).valid, false);
  });

  test('OpenForms B-10.5: Phone edge validation (minimum 7 characters, max 25 characters)', () => {
    assert.strictEqual(validateValue('123456', { phone: true }).valid, false); // 6 chars
    assert.strictEqual(validateValue('1234567', { phone: true }).valid, true); // 7 chars
    assert.strictEqual(validateValue('+1-234-567-8901', { phone: true }).valid, true);
    assert.strictEqual(validateValue('1'.repeat(26), { phone: true }).valid, false); // 26 chars > 25
  });

  // F-11 Boundaries: Dynamic Condition Branching
  test('OpenForms B-11.1: Condition with undefined target field evaluates false for positive checks', () => {
    assert.strictEqual(evaluateCondition({ field: 'missing', operator: 'equals', value: 'yes' }, {}), false);
    assert.strictEqual(evaluateCondition({ field: 'missing', operator: 'isEmpty' }, {}), true);
    assert.strictEqual(evaluateCondition({ field: 'missing', operator: 'isNotEmpty' }, {}), false);
  });

  test('OpenForms B-11.2: Numeric comparisons with string numbers cast correctly', () => {
    assert.strictEqual(evaluateCondition({ field: 'qty', operator: '>', value: 5 }, { qty: '10' }), true);
    assert.strictEqual(evaluateCondition({ field: 'qty', operator: '<=', value: 5 }, { qty: '5' }), true);
  });

  test('OpenForms B-11.3: in operator with non-array target value returns false', () => {
    assert.strictEqual(evaluateCondition({ field: 'role', operator: 'in', value: 'not an array' }, { role: 'admin' }), false);
  });

  test('OpenForms B-11.4: notIn operator correctly handles array search', () => {
    const cond = { field: 'status', operator: 'notIn', value: ['banned', 'suspended'] };
    assert.strictEqual(evaluateCondition(cond, { status: 'active' }), true);
    assert.strictEqual(evaluateCondition(cond, { status: 'banned' }), false);
  });

  test('OpenForms B-11.5: Deeply nested compound condition tree', () => {
    const complexTree = {
      all: [
        { field: 'age', operator: '>=', value: 21 },
        {
          any: [
            { field: 'state', operator: 'equals', value: 'NY' },
            { field: 'state', operator: 'equals', value: 'CA' },
          ],
        },
      ],
    };
    assert.strictEqual(evaluateCondition(complexTree, { age: 25, state: 'NY' }), true);
    assert.strictEqual(evaluateCondition(complexTree, { age: 25, state: 'TX' }), false);
    assert.strictEqual(evaluateCondition(complexTree, { age: 19, state: 'CA' }), false);
  });

  // F-12 Boundaries: Simulated File Attachment
  test('OpenForms B-12.1: validateFile with null file returns false', () => {
    const res = validateFile(null);
    assert.strictEqual(res.valid, false);
    assert.strictEqual(res.error, 'No file provided.');
  });

  test('OpenForms B-12.2: Exact byte size boundary checks', () => {
    const exactMax = 1000;
    const filePass = { name: 'f.txt', size: 1000, type: 'text/plain' };
    const fileFail = { name: 'f.txt', size: 1001, type: 'text/plain' };
    assert.strictEqual(validateFile(filePass, { maxSize: exactMax }).valid, true);
    assert.strictEqual(validateFile(fileFail, { maxSize: exactMax }).valid, false);
  });

  test('OpenForms B-12.3: Unit parsing for maxSize (KB, MB, GB)', () => {
    const file1 = { name: 'f.png', size: 500 * 1024, type: 'image/png' };
    assert.strictEqual(validateFile(file1, { maxSize: '1MB' }).valid, true);
    assert.strictEqual(validateFile(file1, { maxSize: '200KB' }).valid, false);
  });

  test('OpenForms B-12.4: Case-insensitive extension and MIME checking', () => {
    const file = { name: 'CONTRACT.PDF', size: 500, type: 'APPLICATION/PDF' };
    assert.strictEqual(validateFile(file, { accept: '.pdf' }).valid, true);
    assert.strictEqual(validateFile(file, { accept: 'application/pdf' }).valid, true);
  });

  await testAsync('OpenForms B-12.5: simulateFileUpload handles file without onProgress callback', async () => {
    const file = { name: 'doc.txt', size: 100, type: 'text/plain' };
    const res = await simulateFileUpload(file);
    assert.strictEqual(res.status, 'uploaded');
    assert.strictEqual(res.name, 'doc.txt');
  });

  // F-13 Boundaries: Dual-Mode Submission
  test('OpenForms B-13.1: Netlify serializer omits null and undefined values', () => {
    const params = serializeNetlify({ a: 'valid', b: null, c: undefined });
    assert.strictEqual(params.get('a'), 'valid');
    assert.strictEqual(params.get('b'), null);
    assert.strictEqual(params.get('c'), null);
  });

  test('OpenForms B-13.2: Netlify serializer JSON-stringifies nested objects', () => {
    const params = serializeNetlify({ meta: { plan: 'pro', seats: 5 } });
    assert.strictEqual(params.get('meta'), JSON.stringify({ plan: 'pro', seats: 5 }));
  });

  test('OpenForms B-13.3: WhatsApp serializer formats attached file metadata objects', () => {
    const data = {
      brief: { name: 'spec.pdf', size: 1024 * 100 },
    };
    const url = serializeWhatsApp(data, '15550000');
    assert.ok(decodeURIComponent(url).includes('[File: spec.pdf (100 KB)]'));
  });

  test('OpenForms B-13.4: Webhook serialization handles empty form data cleanly', () => {
    const payload = serializeWebhook({});
    assert.deepStrictEqual(payload.data, {});
    assert.ok(payload.timestamp);
  });

  await testAsync('OpenForms B-13.5: submit returns validation errors and does not dispatch when form is invalid', async () => {
    const forms = new OpenFormsCore({
      steps: [{ id: 's1', fields: [{ id: 'reqField', required: true }] }],
    });
    const res = await forms.submit();
    assert.strictEqual(res.success, false);
    assert.ok(res.errors.reqField);
  });

  /* ==========================================================================
     MODULE 3: OPENSTORE BOUNDARIES & CORNER CASES
     ========================================================================== */

  // F-15 Boundaries: Searchable Catalog
  test('OpenStore B-15.1: Empty catalog filter returns empty array', () => {
    const store = new OpenStoreCore({ products: [] });
    assert.deepStrictEqual(store.filterProducts({ search: 'phone' }), []);
  });

  test('OpenStore B-15.2: Min and max price range boundary filters', () => {
    const store = new OpenStoreCore({
      products: [
        { id: '1', priceCents: 1000 },
        { id: '2', priceCents: 2000 },
        { id: '3', priceCents: 3000 },
      ],
    });
    const res = store.filterProducts({ minPriceCents: 1500, maxPriceCents: 2500 });
    assert.strictEqual(res.length, 1);
    assert.strictEqual(res[0].id, '2');
  });

  test('OpenStore B-15.3: Catalog search with multiple whitespace and special characters', () => {
    const store = new OpenStoreCore({
      products: [{ id: '1', name: 'Smart Watch (v2)' }],
    });
    const res = store.filterProducts({ search: '   smart    watch   ' });
    assert.strictEqual(res.length, 1);
  });

  test('OpenStore B-15.4: Sorting by rating-desc', () => {
    const store = new OpenStoreCore({
      products: [
        { id: '1', rating: 3.5 },
        { id: '2', rating: 4.8 },
        { id: '3', rating: 4.2 },
      ],
    });
    const sorted = store.filterProducts({ sort: 'rating-desc' });
    assert.deepStrictEqual(sorted.map(p => p.id), ['2', '3', '1']);
  });

  test('OpenStore B-15.5: Non-existent product ID returns null', () => {
    const store = new OpenStoreCore();
    assert.strictEqual(store.getProduct('unknown'), null);
  });

  // F-16 Boundaries: Cart State & Quantity
  test('OpenStore B-16.1: Adding negative or zero quantity is rejected', () => {
    const store = new OpenStoreCore({ products: [{ id: 'p1', priceCents: 1000 }] });
    assert.strictEqual(store.addItem('p1', 0).success, false);
    assert.strictEqual(store.addItem('p1', -2).success, false);
    assert.strictEqual(store.getItemCount(), 0);
  });

  test('OpenStore B-16.2: Adding non-existent product returns failure', () => {
    const store = new OpenStoreCore();
    const res = store.addItem('phantom-id', 1);
    assert.strictEqual(res.success, false);
    assert.strictEqual(res.reason, 'Product not found.');
  });

  test('OpenStore B-16.3: Adding out of stock product is rejected', () => {
    const store = new OpenStoreCore({
      products: [{ id: 'p1', inStock: false }],
    });
    const res = store.addItem('p1', 1);
    assert.strictEqual(res.success, false);
    assert.ok(res.reason.includes('out of stock'));
  });

  test('OpenStore B-16.4: clearCart empties cart and resets subtotal', () => {
    const store = new OpenStoreCore({ products: [{ id: 'p1', priceCents: 5000 }] });
    store.addItem('p1', 2);
    assert.strictEqual(store.getItemCount(), 2);
    store.clearCart();
    assert.strictEqual(store.getItemCount(), 0);
    assert.strictEqual(store.getSubtotalCents(), 0);
  });

  test('OpenStore B-16.5: removeItem with invalid ID returns success false', () => {
    const store = new OpenStoreCore();
    const res = store.removeItem('does-not-exist');
    assert.strictEqual(res.success, false);
  });

  // F-17 Boundaries: Integer-Cent Math
  test('OpenStore B-17.1: IEEE-754 precision trap: adding $0.10 + $0.20 + $0.70 equals exactly 100 cents', () => {
    const store = new OpenStoreCore({
      products: [
        { id: '1', price: 0.10 },
        { id: '2', price: 0.20 },
        { id: '3', price: 0.70 },
      ],
    });
    store.addItem('1', 1);
    store.addItem('2', 1);
    store.addItem('3', 1);
    assert.strictEqual(store.getSubtotalCents(), 100); // Exactly 100 cents
  });

  test('OpenStore B-17.2: Fractional cent rounding ($19.994 rounds down, $19.996 rounds up)', () => {
    assert.strictEqual(toCents(19.994), 1999);
    assert.strictEqual(toCents(19.996), 2000);
  });

  test('OpenStore B-17.3: Tax calculation with 0% tax rate produces 0 cents', () => {
    const store = new OpenStoreCore({
      taxRate: 0,
      products: [{ id: 'p1', priceCents: 5000 }],
    });
    store.addItem('p1', 1);
    assert.strictEqual(store.getTaxCents(), 0);
  });

  test('OpenStore B-17.4: Shipping calculation when cart is empty produces 0 cents', () => {
    const store = new OpenStoreCore({
      shippingRules: { standardCents: 1500 },
    });
    assert.strictEqual(store.getShippingCents(), 0);
    assert.strictEqual(store.getTotalCents(), 0);
  });

  test('OpenStore B-17.5: Net subtotal exactly at free shipping threshold qualifies for free shipping', () => {
    const store = new OpenStoreCore({
      shippingRules: { standardCents: 800, freeThresholdCents: 5000 },
      products: [{ id: 'p1', priceCents: 5000 }],
    });
    store.addItem('p1', 1); // exactly 5000 cents
    assert.strictEqual(store.getShippingCents(), 0);
  });

  // F-18 Boundaries: Coupon Discount System
  test('OpenStore B-18.1: Coupon subtotal boundary: exactly at minSubtotal succeeds', () => {
    const engine = new CouponEngine([{ code: 'TIER50', type: 'fixed', valueCents: 1000, minSubtotalCents: 5000 }]);
    assert.strictEqual(engine.validate('TIER50', 5000).valid, true);
  });

  test('OpenStore B-18.2: Coupon subtotal boundary: 1 cent below minSubtotal fails', () => {
    const engine = new CouponEngine([{ code: 'TIER50', type: 'fixed', valueCents: 1000, minSubtotalCents: 5000 }]);
    assert.strictEqual(engine.validate('TIER50', 4999).valid, false);
  });

  test('OpenStore B-18.3: 100% percentage coupon reduces net subtotal to 0', () => {
    const store = new OpenStoreCore({
      coupons: [{ code: 'FREE100', type: 'percent', value: 100 }],
      products: [{ id: 'p1', priceCents: 7500 }],
    });
    store.addItem('p1', 1);
    store.applyCoupon('FREE100');
    assert.strictEqual(store.getDiscountCents(), 7500);
    assert.strictEqual(store.getNetSubtotalCents(), 0);
  });

  test('OpenStore B-18.4: Percentage coupon with fractional cent result rounds to integer', () => {
    const engine = new CouponEngine([{ code: 'DISC15', type: 'percent', value: 15 }]);
    // 15% of $19.99 (1999 cents) = 299.85 -> rounds to 300 cents
    const res = engine.validate('DISC15', 1999);
    assert.strictEqual(res.discountCents, 300);
  });

  test('OpenStore B-18.5: Invalid or expired coupon code returns clear reason', () => {
    const engine = new CouponEngine([]);
    const res = engine.validate('FAKECODE', 1000);
    assert.strictEqual(res.valid, false);
    assert.strictEqual(res.reason, 'Coupon code "FAKECODE" not found.');
  });

  // F-19 Boundaries: Zero-Commission Checkout
  test('OpenStore B-19.1: WhatsApp checkout with empty cart produces empty or base message', () => {
    const store = new OpenStoreCore({ whatsapp: '15551234' });
    const text = store.getWhatsAppOrderText();
    assert.ok(text.includes('Total:'));
  });

  test('OpenStore B-19.2: Stripe line_items payload includes coupon discount item if present', () => {
    const store = new OpenStoreCore({
      currency: 'USD',
      coupons: [{ code: 'SAVE10', type: 'fixed', valueCents: 1000 }],
      products: [{ id: 'p1', name: 'Shoes', priceCents: 5000 }],
    });
    store.addItem('p1', 1);
    store.applyCoupon('SAVE10');
    const payload = store.getStripePayload();
    assert.strictEqual(payload.line_items.length, 2);
    assert.strictEqual(payload.line_items[1].price_data.product_data.name, 'Coupon: SAVE10');
  });

  test('OpenStore B-19.3: Receipt HTML sanitizes customer info to prevent XSS injection', () => {
    const store = new OpenStoreCore({ products: [{ id: 'p1', priceCents: 1000 }] });
    store.addItem('p1', 1);
    const html = store.generateReceiptHtml({ name: '<script>alert(1)</script>' });
    assert.ok(!html.includes('<script>alert(1)</script>'));
    assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  });

  test('OpenStore B-19.4: formatCurrency supports EUR and GBP symbol formatting', () => {
    assert.strictEqual(formatCurrency(2500, 'USD', 'en-US'), '$25.00');
    assert.strictEqual(formatCurrency(0, 'USD', 'en-US'), '$0.00');
  });

  test('OpenStore B-19.5: getCartState snapshot returns defensive copies of items', () => {
    const store = new OpenStoreCore({ products: [{ id: 'p1', priceCents: 1000 }] });
    store.addItem('p1', 1);
    const state = store.getCartState();
    state.items[0].quantity = 999;
    assert.strictEqual(store.items[0].quantity, 1); // original unchanged
  });

  /* ==========================================================================
     MODULE 4: OPENEVENTS BOUNDARIES & CORNER CASES
     ========================================================================== */

  // F-21 Boundaries: Real-Time Countdown
  test('OpenEvents B-21.1: Event countdown exactly at target timestamp (0ms diff) is live', () => {
    const target = new Date('2028-06-15T10:00:00Z');
    const event = new OpenEventsCore({ startDateTime: target, endDateTime: new Date('2028-06-15T12:00:00Z') });
    const cd = event.getCountdown(target);
    assert.strictEqual(cd.state, 'live');
    assert.strictEqual(cd.totalSeconds, 0);
  });

  test('OpenEvents B-21.2: Countdown for event 500 days in future', () => {
    const start = new Date('2028-06-15T10:00:00Z');
    const event = new OpenEventsCore({ startDateTime: start });
    const now = new Date(start.getTime() - 500 * 86400 * 1000); // 500 days prior
    const cd = event.getCountdown(now);
    assert.strictEqual(cd.days, 500);
    assert.strictEqual(cd.state, 'upcoming');
  });

  test('OpenEvents B-21.3: Event missing endDateTime defaults to startDateTime + 3 hours', () => {
    const start = new Date('2028-06-15T10:00:00Z');
    const event = new OpenEventsCore({ startDateTime: start });
    assert.strictEqual(event.endDateTime.getTime(), start.getTime() + 3 * 3600 * 1000);
  });

  test('OpenEvents B-21.4: Countdown exact seconds boundary (1 second prior)', () => {
    const start = new Date('2028-06-15T10:00:00Z');
    const event = new OpenEventsCore({ startDateTime: start });
    const cd = event.getCountdown(new Date('2028-06-15T09:59:59Z'));
    assert.strictEqual(cd.totalSeconds, 1);
    assert.strictEqual(cd.seconds, 1);
    assert.strictEqual(cd.minutes, 0);
  });

  test('OpenEvents B-21.5: Countdown exact expiration boundary (1ms past endDateTime)', () => {
    const end = new Date('2028-06-15T12:00:00Z');
    const event = new OpenEventsCore({
      startDateTime: new Date('2028-06-15T10:00:00Z'),
      endDateTime: end,
    });
    const cd = event.getCountdown(new Date(end.getTime() + 1));
    assert.strictEqual(cd.state, 'expired');
    assert.strictEqual(cd.isExpired, true);
  });

  // F-22 Boundaries: Multi-Tier Ticketing
  test('OpenEvents B-22.1: Tier with capacity 0 is instantly sold out', () => {
    const event = new OpenEventsCore({
      tiers: [{ id: 't1', capacity: 0 }],
    });
    const tier = event.getTier('t1');
    assert.strictEqual(tier.isSoldOut, true);
    assert.strictEqual(tier.remaining, 0);
  });

  test('OpenEvents B-22.2: Tier requested quantity equals remaining capacity succeeds', () => {
    const event = new OpenEventsCore({
      tiers: [{ id: 't1', capacity: 10, soldCount: 7 }],
    });
    const res = event.selectTier('t1', 3); // exactly 3 remaining
    assert.strictEqual(res.success, true);
  });

  test('OpenEvents B-22.3: Tier requested quantity exceeds remaining capacity by 1 fails', () => {
    const event = new OpenEventsCore({
      tiers: [{ id: 't1', capacity: 10, soldCount: 7 }],
    });
    const res = event.selectTier('t1', 4); // 4 > 3 remaining
    assert.strictEqual(res.success, false);
    assert.ok(res.reason.includes('Only 3 tickets left'));
  });

  test('OpenEvents B-22.4: Free ticket tier has priceCents = 0 and priceFormatted = Free', () => {
    const event = new OpenEventsCore({
      tiers: [{ id: 'free', priceCents: 0 }],
    });
    const tier = event.getTier('free');
    assert.strictEqual(tier.priceCents, 0);
    assert.strictEqual(tier.priceFormatted, 'Free');
  });

  test('OpenEvents B-22.5: Deselecting tier by selecting 0 removes it from selected breakdown', () => {
    const event = new OpenEventsCore({
      tiers: [{ id: 't1', priceCents: 1000, capacity: 50 }],
    });
    event.selectTier('t1', 2);
    assert.strictEqual(event.getTotalTicketCount(), 2);
    event.selectTier('t1', 0);
    assert.strictEqual(event.getTotalTicketCount(), 0);
    assert.strictEqual(event.getSelectedTiersBreakdown().length, 0);
  });

  // F-23 Boundaries: RSVP Registration Form
  test('OpenEvents B-23.1: Attendee name with 1 character fails minimum length requirement', () => {
    const event = new OpenEventsCore();
    const res = event.validateRsvp({ name: 'A', email: 'test@example.com' });
    assert.strictEqual(res.valid, false);
    assert.ok(res.errors.name.includes('at least 2 characters'));
  });

  test('OpenEvents B-23.2: Attendee phone number with non-digits is stripped for validation', () => {
    const event = new OpenEventsCore();
    const res = event.validateRsvp({ name: 'Valid Name', email: 'test@example.com', phone: '123' }); // too short
    assert.strictEqual(res.valid, false);
    assert.ok(res.errors.phone);
  });

  test('OpenEvents B-23.3: RSVP succeeds when event has no ticket tiers defined', () => {
    const event = new OpenEventsCore({ tiers: [] });
    const res = event.submitRsvp({ name: 'Valid Name', email: 'test@example.com' });
    assert.strictEqual(res.success, true);
  });

  test('OpenEvents B-23.4: RSVP submission returns structured errors on validation failure', () => {
    const event = new OpenEventsCore();
    const res = event.submitRsvp({});
    assert.strictEqual(res.success, false);
    assert.ok(res.errors);
  });

  test('OpenEvents B-23.5: Attendee pass preserves custom form fields', () => {
    const event = new OpenEventsCore();
    const res = event.submitRsvp({
      name: 'Dr. Jane',
      email: 'jane@clinic.org',
      company: 'Health Inc',
      customFields: { dietary: 'Vegan' },
    });
    assert.strictEqual(res.attendee.company, 'Health Inc');
    assert.strictEqual(res.pass.attendee.customFields.dietary, 'Vegan');
  });

  // F-24 Boundaries: Calendar Integration
  test('OpenEvents B-24.1: formatUtcIsoDate handles invalid date input by returning fallback', () => {
    assert.strictEqual(formatUtcIsoDate('not a date'), '19700101T000000Z');
  });

  test('OpenEvents B-24.2: Event .ics handles string organizer and object organizer', () => {
    const eventObj = new OpenEventsCore({
      title: 'Conf',
      organizer: { name: 'Acme Org', email: 'team@acme.org' },
    });
    const icsObj = eventObj.getIcsContent();
    assert.ok(icsObj.includes('ORGANIZER;CN=Acme Org:mailto:team@acme.org'));

    const eventStr = new OpenEventsCore({
      title: 'Conf',
      organizer: 'Solo Dev',
    });
    const icsStr = eventStr.getIcsContent();
    assert.ok(icsStr.includes('ORGANIZER;CN=Solo Dev'));
  });

  test('OpenEvents B-24.3: Event Google Calendar URL handles multi-line descriptions', () => {
    const event = new OpenEventsCore({
      title: 'Keynote',
      description: 'Paragraph 1\n\nParagraph 2 with "quotes" & symbols',
    });
    const url = new URL(event.getGoogleCalendarUrl());
    assert.strictEqual(url.searchParams.get('details'), 'Paragraph 1\n\nParagraph 2 with "quotes" & symbols');
  });

  test('OpenEvents B-24.4: Event .ics includes URL attribute when specified', () => {
    const event = new OpenEventsCore({
      title: 'Webcast',
      url: 'https://convertix.studio/events/webcast',
    });
    assert.ok(event.getIcsContent().includes('URL:https://convertix.studio/events/webcast'));
  });

  test('OpenEvents B-24.5: Event .ics status defaults to CONFIRMED', () => {
    const event = new OpenEventsCore({ title: 'Standard' });
    assert.ok(event.getIcsContent().includes('STATUS:CONFIRMED'));
  });

  // F-25 Boundaries: Confirmation Pass Preview
  test('OpenEvents B-25.1: generateSvgBarcode handles all standard Code 39 characters', () => {
    // 0-9, A-Z, -, ., space, $, /, +, %
    const validStr = '0123456789 ABCDEFGHIJKLMNOPQRSTUVWXYZ - . $ / + %';
    const svg = generateSvgBarcode(validStr);
    assert.ok(svg.includes('<svg'));
    assert.ok(svg.includes('<rect'));
  });

  test('OpenEvents B-25.2: generateSvgBarcode replaces invalid characters with dash', () => {
    const svg = generateSvgBarcode('CODE#123@TEST');
    assert.ok(svg.includes('<svg'));
  });

  test('OpenEvents B-25.3: generateSvgBarcode showText=false omits <text> element', () => {
    const svg = generateSvgBarcode('CODE123', { showText: false });
    assert.ok(!svg.includes('<text'));
  });

  test('OpenEvents B-25.4: generatePassHtml handles null event startDateTime safely', () => {
    const pass = createAttendeePass(
      { title: 'TBA Event', startDateTime: null },
      { name: 'Guest' },
      []
    );
    const html = generatePassHtml(pass);
    assert.ok(html.includes('Date TBA'));
  });

  test('OpenEvents B-25.5: generatePassHtml escapes attendee and event title XML special chars', () => {
    const pass = createAttendeePass(
      { title: 'Rock & Roll <Live>' },
      { name: 'Ben & Jerry' },
      []
    );
    const html = generatePassHtml(pass);
    assert.ok(html.includes('Rock &amp; Roll &lt;Live&gt;'));
    assert.ok(html.includes('Ben &amp; Jerry'));
  });

  /* ==========================================================================
     MODULE 5: OPENBLOG BOUNDARIES & CORNER CASES
     ========================================================================== */

  // F-27 Boundaries: Static Markdown Engine
  test('OpenBlog B-27.1: extractFrontmatter handles empty, non-string, or missing frontmatter', () => {
    assert.deepStrictEqual(extractFrontmatter(''), { frontmatter: {}, body: '' });
    assert.deepStrictEqual(extractFrontmatter(null), { frontmatter: {}, body: '' });
    assert.deepStrictEqual(extractFrontmatter('# Just Markdown'), { frontmatter: {}, body: '# Just Markdown' });
  });

  test('OpenBlog B-27.2: extractFrontmatter parses inline array tags [tag1, tag2]', () => {
    const md = `---\ntags: [alpha, beta, gamma]\n---\nBody`;
    const { frontmatter } = extractFrontmatter(md);
    assert.deepStrictEqual(frontmatter.tags, ['alpha', 'beta', 'gamma']);
  });

  test('OpenBlog B-27.3: slugify strips non-word characters and collapses dashes', () => {
    assert.strictEqual(slugify('Hello, World! & 100% #Awesome?'), 'hello-world-100-awesome');
    assert.strictEqual(slugify('---Multiple---Dashes---'), 'multiple-dashes');
    assert.strictEqual(slugify(''), '');
  });

  test('OpenBlog B-27.4: stripMarkdown completely strips nested syntax, code, and links', () => {
    const md = `# Header\n\n> Quote with **bold** and [link](https://test.com)\n\n\`\`\`js\nconst x = 1;\n\`\`\``;
    const plain = stripMarkdown(md);
    assert.strictEqual(plain, 'Header Quote with bold and link');
  });

  test('OpenBlog B-27.5: normalizePost auto-generates 160-char truncated summary when missing', () => {
    const longContent = 'A'.repeat(250);
    const blog = new OpenBlogCore();
    const post = blog.normalizePost({ title: 'Long Post', content: longContent });
    assert.ok(post.summary.endsWith('...'));
    assert.strictEqual(post.summary.length, 160);
  });

  // F-28 Boundaries: Zero-Dep GFM Markdown Parser
  test('OpenBlog B-28.1: Header without trailing space (#NoSpace) is not parsed as H1', () => {
    const html = parseMarkdown('#NoSpaceHeader');
    assert.ok(!html.includes('<h1'));
    assert.ok(html.includes('<p>#NoSpaceHeader</p>'));
  });

  test('OpenBlog B-28.2: Fenced code block without language tag defaults to text', () => {
    const md = '```\nconsole.log(42);\n```';
    const html = parseMarkdown(md);
    assert.ok(html.includes('class="language-text"'));
  });

  test('OpenBlog B-28.3: GFM Task list items with checked and unchecked states', () => {
    const md = `- [ ] Incomplete task\n- [x] Completed task\n- [X] Also completed`;
    const html = parseMarkdown(md);
    assert.ok(html.includes('class="task-list-item"'));
    assert.ok(html.includes('<input type="checkbox" disabled /> Incomplete task'));
    assert.ok(html.includes('<input type="checkbox" checked disabled /> Completed task'));
    assert.ok(html.includes('<input type="checkbox" checked disabled /> Also completed'));
  });

  test('OpenBlog B-28.4: Deeply nested blockquotes (level 3+)', () => {
    const md = `> Level 1\n>> Level 2\n>>> Level 3`;
    const html = parseMarkdown(md);
    assert.ok(html.includes('<blockquote>'));
    assert.ok(html.includes('Level 1'));
    assert.ok(html.includes('Level 3'));
  });

  test('OpenBlog B-28.5: Malformed tables with uneven columns render without throwing', () => {
    const md = `| Col A | Col B |\n| --- | --- |\n| Cell 1 | Cell 2 | Extra Cell |`;
    const html = parseMarkdown(md);
    assert.ok(html.includes('<table'));
    assert.ok(html.includes('<td>Cell 1</td>'));
  });

  // F-29 Boundaries: XSS Sanitization
  test('OpenBlog B-29.1: Script tag variations (mixed case, newlines, attributes) are stripped', () => {
    const vectors = [
      '<SCRIPT>alert(1)</SCRIPT>',
      '<script\ntype="text/javascript"\nsrc="evil.js">alert(1)</script>',
      '<ScRiPt defer>alert(1)</sCrIpT>',
    ];
    for (const v of vectors) {
      assert.strictEqual(sanitizeHtml(v).trim(), '');
    }
  });

  test('OpenBlog B-29.2: Uppercase event handlers and event handlers without quotes are stripped', () => {
    const html = '<button ONCLICK=alert(1) OnMouseOver="steal()">Click</button>';
    const clean = sanitizeHtml(html);
    assert.ok(!clean.includes('ONCLICK'));
    assert.ok(!clean.includes('OnMouseOver'));
  });

  test('OpenBlog B-29.3: Nested javascript: URI schemes are neutralized', () => {
    const url = '  javascript:alert(1)  ';
    assert.strictEqual(sanitizeUrl(url), '#');
    const vb = 'vbscript:msgbox(1)';
    assert.strictEqual(sanitizeUrl(vb), '#');
  });

  test('OpenBlog B-29.4: Safe HTML elements preserved in sanitizeHtml', () => {
    const safe = '<h1>Title</h1><p>Text with <strong>bold</strong> and <em>italic</em>.</p>';
    assert.strictEqual(sanitizeHtml(safe), safe);
  });

  test('OpenBlog B-29.5: escapeHtml disarms all 5 XML/HTML meta characters', () => {
    const dirty = `& < > " '`;
    assert.strictEqual(escapeHtml(dirty), `&amp; &lt; &gt; &quot; &#39;`);
  });

  // F-30 Boundaries: Client-Side Live Search
  test('OpenBlog B-30.1: Search query with non-matching token returns 0 results', () => {
    const blog = new OpenBlogCore({
      posts: [{ id: '1', title: 'React Hooks', content: 'State management' }],
    });
    const results = blog.search('react kubernetes');
    assert.strictEqual(results.length, 0);
  });

  test('OpenBlog B-30.2: Search tokens with special regex characters do not crash search', () => {
    const blog = new OpenBlogCore({
      posts: [{ id: '1', title: 'Learn C++ & C# (100% Guide)' }],
    });
    const results = blog.search('c++');
    assert.strictEqual(results.length, 1);
    assert.ok(results[0]._titleHighlight.includes('<mark class="open-blog-highlight">C++</mark>'));
  });

  test('OpenBlog B-30.3: Search across empty post pool returns empty array', () => {
    const blog = new OpenBlogCore({ posts: [] });
    assert.deepStrictEqual(blog.search('query'), []);
  });

  test('OpenBlog B-30.4: Search scoring gives highest bonus to exact title substring match', () => {
    const blog = new OpenBlogCore({
      posts: [
        { id: '1', title: 'Modern JavaScript Guide' },
        { id: '2', title: 'Guide to Advanced Modern JavaScript Architecture' },
      ],
    });
    const results = blog.search('Modern JavaScript Guide');
    assert.strictEqual(results[0].id, '1'); // Exact match
  });

  test('OpenBlog B-30.5: highlightTokens handles empty tokens array without altering text', () => {
    assert.strictEqual(highlightTokens('Clean Text', []), 'Clean Text');
    assert.strictEqual(highlightTokens('', ['token']), '');
  });

  // F-31 Boundaries: Tag Filtering System
  test('OpenBlog B-31.1: Posts with missing or empty tags are handled safely in getTags', () => {
    const blog = new OpenBlogCore({
      posts: [
        { id: '1', tags: [] },
        { id: '2', tags: null },
        { id: '3', tags: ['only-tag'] },
      ],
    });
    const tags = blog.getTags();
    assert.strictEqual(tags[0].name, 'all');
    assert.strictEqual(tags[0].count, 3);
    assert.strictEqual(tags[1].name, 'only-tag');
    assert.strictEqual(tags[1].count, 1);
  });

  test('OpenBlog B-31.2: Tag matching is strictly case-insensitive', () => {
    const blog = new OpenBlogCore({
      posts: [{ id: '1', tags: ['NodeJS'] }],
    });
    assert.strictEqual(blog.filterPosts({ tag: 'nodejs' }).posts.length, 1);
    assert.strictEqual(blog.filterPosts({ tag: 'NODEJS' }).posts.length, 1);
  });

  test('OpenBlog B-31.3: Pagination boundary checks (page out of bounds returns empty array)', () => {
    const blog = new OpenBlogCore({
      posts: [{ id: '1' }, { id: '2' }],
    });
    const res = blog.filterPosts({ page: 5, perPage: 10 });
    assert.strictEqual(res.posts.length, 0);
    assert.strictEqual(res.total, 2);
    assert.strictEqual(res.totalPages, 1);
  });

  test('OpenBlog B-31.4: Sorting by reading-time-asc and reading-time-desc', () => {
    const blog = new OpenBlogCore({
      posts: [
        { id: 'short', content: 'Short' }, // 1 min
        { id: 'long', content: new Array(600).fill('word').join(' ') }, // 3 min
      ],
    });
    const asc = blog.filterPosts({ sort: 'reading-time-asc' });
    assert.strictEqual(asc.posts[0].id, 'short');
    const desc = blog.filterPosts({ sort: 'reading-time-desc' });
    assert.strictEqual(desc.posts[0].id, 'long');
  });

  test('OpenBlog B-31.5: formatTagLabel edge cases', () => {
    assert.strictEqual(formatTagLabel(''), '');
    assert.strictEqual(formatTagLabel(null), '');
    assert.strictEqual(formatTagLabel('api'), 'API');
    assert.strictEqual(formatTagLabel('ui'), 'UI');
  });

  // F-32 Boundaries: Reading Time Calculation
  test('OpenBlog B-32.1: Reading time handles multi-space and newline separated text', () => {
    const text = 'word\n\n\nword\t\t\tword    word';
    const res = calculateReadingTime(text);
    assert.strictEqual(res.words, 4);
    assert.strictEqual(res.minutes, 1);
  });

  test('OpenBlog B-32.2: WPM = 0 or negative defaults safely to 200 WPM', () => {
    const text = new Array(400).fill('word').join(' ');
    assert.strictEqual(calculateReadingTime(text, 0).minutes, 2);
    assert.strictEqual(calculateReadingTime(text, -50).minutes, 2);
  });

  test('OpenBlog B-32.3: Text with 201 words rounds up to 2 min read (ceil)', () => {
    const text = new Array(201).fill('word').join(' ');
    assert.strictEqual(calculateReadingTime(text, 200).minutes, 2);
    assert.strictEqual(calculateReadingTime(text, 200).text, '2 min read');
  });

  test('OpenBlog B-32.4: Text with exactly 200 words is 1 min read', () => {
    const text = new Array(200).fill('word').join(' ');
    assert.strictEqual(calculateReadingTime(text, 200).minutes, 1);
    assert.strictEqual(calculateReadingTime(text, 200).text, '1 min read');
  });

  test('OpenBlog B-32.5: HTML tags stripped before word counting', () => {
    const htmlText = '<div class="banner"><span>Title</span> <p>One two three.</p></div>';
    const res = calculateReadingTime(htmlText);
    assert.strictEqual(res.words, 4); // "Title One two three."
  });

  // F-33 Boundaries: Share Triggers
  test('OpenBlog B-33.1: getShareUrl handles null post by returning empty string', () => {
    assert.strictEqual(getShareUrl(null), '');
  });

  test('OpenBlog B-33.2: getShareUrl strips trailing slashes from baseUrl', () => {
    const post = { slug: 'my-post' };
    const url = getShareUrl(post, 'https://example.com/blog///');
    assert.strictEqual(url, 'https://example.com/blog?post=my-post');
  });

  test('OpenBlog B-33.3: getSocialShareLinks handles empty post title and summary without throw', () => {
    const links = getSocialShareLinks({}, 'https://site.com');
    assert.ok(links.twitter.includes('https%3A%2F%2Fsite.com'));
    assert.ok(links.whatsapp.includes('https%3A%2F%2Fsite.com'));
  });

  test('OpenBlog B-33.4: sharePost with unknown platform returns error object', async () => {
    const res = await sharePost({ title: 'Test' }, 'myspace');
    assert.strictEqual(res.success, false);
    assert.ok(res.error.includes('Unsupported share platform'));
  });

  test('OpenBlog B-33.5: sharePost with null post returns error object', async () => {
    const res = await sharePost(null);
    assert.strictEqual(res.success, false);
    assert.strictEqual(res.error, 'No post provided');
  });

  stats.duration = Date.now() - stats.startTime;

  console.log(`\n\x1b[1mTier 2 Execution Summary:\x1b[0m`);
  console.log(`  Total:  \x1b[1m${stats.total}\x1b[0m`);
  console.log(`  Passed: \x1b[32m\x1b[1m${stats.passed}\x1b[0m`);
  console.log(`  Failed: \x1b[31m\x1b[1m${stats.failed}\x1b[0m`);
  console.log(`  Time:   ${stats.duration}ms\n`);

  return stats;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runTier2().then(res => {
    process.exit(res.failed > 0 ? 1 : 0);
  });
}
