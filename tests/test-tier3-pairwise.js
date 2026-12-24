/**
 * OpenSource Web Suite — Test Suite: Tier 3
 * Cross-Feature Combinations (Pairwise & Integration Interactions)
 * Pure Node.js with zero external dependencies (using node:assert/strict).
 */

import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

// OpenBook imports
import { OpenBookCore } from '../src/book/core.js';
import { parseLocalToUtc, getTimezoneParts } from '../src/book/timezone.js';
import { generateIcs as createBookIcs } from '../src/book/ics.js';

// OpenForms imports
import { OpenFormsCore, simulateFileUpload } from '../src/forms/core.js';
import { serializeNetlify, serializeWebhook } from '../src/forms/submission.js';

// OpenStore imports
import { OpenStoreCore } from '../src/store/core.js';
import { CouponEngine } from '../src/store/coupon.js';
import { generateStripePayload, generateWhatsAppOrderText } from '../src/store/receipt.js';

// OpenEvents imports
import { OpenEventsCore } from '../src/events/core.js';
import { generatePassHtml } from '../src/events/pass.js';

// OpenBlog imports
import { OpenBlogCore } from '../src/blog/core.js';
import { parseMarkdown, sanitizeHtml } from '../src/blog/parser.js';

export async function runTier3() {
  const stats = {
    name: 'Tier 3: Cross-Feature Combinations',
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

  async function testAsync(name, fn) {
    stats.total++;
    try {
      await fn();
      stats.passed++;
    } catch (err) {
      stats.failed++;
      stats.errors.push({ name, error: err });
      console.error(`  \x1b[31m✖ [FAIL]\x1b[0m ${name}`);
      console.error(`    ${err.message}`);
    }
  }

  console.log(`\n\x1b[1m\x1b[36m============================================================\x1b[0m`);
  console.log(`\x1b[1m\x1b[36m RUNNING TIER 3: CROSS-FEATURE PAIRWISE COMBINATIONS\x1b[0m`);
  console.log(`\x1b[1m\x1b[36m============================================================\x1b[0m\n`);

  /* ==========================================================================
     PAIRWISE COMBINATIONS: OPENSTORE (E-COMMERCE)
     ========================================================================== */

  test('Pairwise 1: Multi-item cart with options + percentage coupon + tax + tiered shipping', () => {
    const store = new OpenStoreCore({
      taxRate: 0.08, // 8%
      shippingRules: { standardCents: 1500, freeThresholdCents: 15000 }, // $15 standard, free at $150
      coupons: [{ code: 'SAVE20', type: 'percent', value: 20 }],
      products: [
        { id: 'hoodie', name: 'Hoodie', priceCents: 8000 },
        { id: 'tshirt', name: 'T-Shirt', priceCents: 3000 },
      ],
    });

    // 1 Hoodie (L/Black) = $80.00
    store.addItem('hoodie', 1, { size: 'L', color: 'Black' });
    // 2 T-Shirts (M/White) = $60.00
    store.addItem('tshirt', 2, { size: 'M', color: 'White' });

    // Subtotal: $140.00 (14000 cents)
    assert.strictEqual(store.getSubtotalCents(), 14000);

    // Apply 20% coupon: 20% of 14000 = 2800 cents ($28.00)
    const couponRes = store.applyCoupon('SAVE20');
    assert.strictEqual(couponRes.success, true);
    assert.strictEqual(store.getDiscountCents(), 2800);

    // Net Subtotal: 14000 - 2800 = 11200 cents ($112.00)
    assert.strictEqual(store.getNetSubtotalCents(), 11200);

    // Tax (8% of 11200): 896 cents ($8.96)
    assert.strictEqual(store.getTaxCents(), 896);

    // Shipping: net subtotal $112 < $150 free threshold => standard $15.00 (1500 cents)
    assert.strictEqual(store.getShippingCents(), 1500);

    // Total: 11200 + 896 + 1500 = 13596 cents ($135.96)
    assert.strictEqual(store.getTotalCents(), 13596);
    assert.strictEqual(store.getCartState().totalFormatted, '$135.96');
  });

  test('Pairwise 2: Dynamic coupon drop & recovery across quantity updates', () => {
    const store = new OpenStoreCore({
      coupons: [{ code: 'MIN100', type: 'fixed', valueCents: 2500, minSubtotalCents: 10000 }],
      products: [{ id: 'p1', priceCents: 6000 }],
    });

    // 2 items = $120.00 (12000 cents) >= $100.00 minSubtotal
    store.addItem('p1', 2);
    const applyRes = store.applyCoupon('MIN100');
    assert.strictEqual(applyRes.success, true);
    assert.strictEqual(store.getDiscountCents(), 2500);

    // Drop quantity to 1 = $60.00 (6000 cents) < $100.00 minSubtotal
    store.updateQuantity('p1', 1);
    assert.strictEqual(store.appliedCoupon, null);
    assert.strictEqual(store.getDiscountCents(), 0);
    assert.ok(store.lastCouponNotice.includes('MIN100'));

    // Increase quantity back to 2 = $120.00
    store.updateQuantity('p1', 2);
    // User re-applies coupon
    assert.strictEqual(store.applyCoupon('MIN100').success, true);
    assert.strictEqual(store.getDiscountCents(), 2500);
  });

  test('Pairwise 3: E-Commerce cart checkout payload alignment (WhatsApp & Stripe consistency)', () => {
    const store = new OpenStoreCore({
      currency: 'USD',
      whatsapp: '15559876',
      coupons: [{ code: 'VIP10', type: 'percent', value: 10 }],
      products: [
        { id: 'shoes', name: 'Running Shoes', priceCents: 10000 },
        { id: 'bottle', name: 'Water Bottle', priceCents: 2000 },
      ],
    });

    store.addItem('shoes', 1);
    store.addItem('bottle', 2); // subtotal 14000 cents ($140.00)
    store.applyCoupon('VIP10'); // 10% = 1400 cents ($14.00), net = 12600 cents ($126.00)

    const state = store.getCartState();

    // Verify WhatsApp order text
    const waText = store.getWhatsAppOrderText({ name: 'Jordan' });
    assert.ok(waText.includes('1x Running Shoes'));
    assert.ok(waText.includes('2x Water Bottle'));
    assert.ok(waText.includes('$126.00'));

    // Verify Stripe payload
    const stripePayload = store.getStripePayload();
    assert.strictEqual(stripePayload.line_items.length, 3); // 2 products + 1 discount line
    assert.strictEqual(stripePayload.line_items[0].price_data.unit_amount, 10000);
    assert.strictEqual(stripePayload.line_items[1].price_data.unit_amount, 2000);
    assert.strictEqual(stripePayload.line_items[1].quantity, 2);
    assert.strictEqual(stripePayload.line_items[2].price_data.unit_amount, -1400);

    // Sum of Stripe items equals exact cart net total
    const stripeSum = stripePayload.line_items.reduce(
      (sum, item) => sum + item.price_data.unit_amount * item.quantity,
      0
    );
    assert.strictEqual(stripeSum, state.totalCents);
  });

  /* ==========================================================================
     PAIRWISE COMBINATIONS: OPENBOOK (BOOKING & TIMEZONES)
     ========================================================================== */

  test('Pairwise 4: Booking across international timezone boundaries with UTC calendar sync', () => {
    // Service provider in America/New_York (UTC-4 in summer)
    // Client booking slot for 2028-07-15 at 14:00 New York time
    const bookNY = new OpenBookCore({
      timezone: 'America/New_York',
      services: [{ id: 'consult', title: 'Strategy Session', duration: 60, price: 200 }],
    });

    bookNY.selectDate('2028-07-15');
    bookNY.selectSlot('14:00');
    bookNY.setClientInfo({ name: 'Kenji', email: 'kenji@tokyo.jp' });

    const summary = bookNY.getBookingSummary();
    // 14:00 EDT (UTC-4) = 18:00 UTC
    assert.strictEqual(summary.utcIsoStart, '2028-07-15T18:00:00.000Z');
    assert.strictEqual(summary.utcIsoEnd, '2028-07-15T19:00:00.000Z');

    // Google Calendar URL must specify exact UTC interval
    const gCalUrl = new URL(bookNY.generateGoogleCalendarUrl());
    assert.strictEqual(gCalUrl.searchParams.get('dates'), '20280715T180000Z/20280715T190000Z');

    // RFC 5545 ICS payload must specify exact DTSTART and DTEND in UTC
    const icsContent = bookNY.generateIcs();
    assert.ok(icsContent.includes('DTSTART:20280715T180000Z'));
    assert.ok(icsContent.includes('DTEND:20280715T190000Z'));

    // Viewed from client in Asia/Tokyo (UTC+9): 18:00 UTC = July 16 at 03:00 AM JST
    const tokyoParts = getTimezoneParts(summary.utcStart, 'Asia/Tokyo');
    assert.strictEqual(tokyoParts.year, 2028);
    assert.strictEqual(tokyoParts.month, 7);
    assert.strictEqual(tokyoParts.day, 16);
    assert.strictEqual(tokyoParts.hour, 3);
  });

  test('Pairwise 5: Booking buffer intervals combined with blocked slots and blocked days of week', () => {
    const book = new OpenBookCore({
      startHour: 9,
      endHour: 13, // 4 hours = 240 mins
      slotInterval: 45,
      buffer: 15, // 45m duration + 15m buffer = 60m step (09:00, 10:00, 11:00, 12:00)
      blockedDates: [0, 6], // Block weekends
      blockedSlots: { '2028-07-17': ['10:00'] }, // Block 10:00 on Monday
      pastSlotFiltering: false,
      services: [{ id: 's1', duration: 45 }],
    });

    // 2028-07-16 is Sunday (Day 0) -> 0 slots
    assert.strictEqual(book.getSlots('2028-07-16', 's1', 'UTC').length, 0);

    // 2028-07-17 is Monday -> slots at 09:00, 11:00, 12:00 (10:00 blocked)
    const slots = book.getSlots('2028-07-17', 's1', 'UTC');
    assert.strictEqual(slots.length, 3);
    assert.deepStrictEqual(slots.map(s => s.time), ['09:00', '11:00', '12:00']);
  });

  /* ==========================================================================
     PAIRWISE COMBINATIONS: OPENEVENTS (COUNTDOWN & TICKETING & PASS)
     ========================================================================== */

  test('Pairwise 6: Event countdown expiration interacts with ticket tier limits and RSVP blocking', () => {
    const pastStart = new Date('2028-01-01T10:00:00Z');
    const pastEnd = new Date('2028-01-01T14:00:00Z');
    const event = new OpenEventsCore({
      startDateTime: pastStart,
      endDateTime: pastEnd,
      tiers: [
        { id: 't1', name: 'General', priceCents: 5000, capacity: 10, soldCount: 10 }, // Sold out
      ],
    });

    const nowAfter = new Date('2028-01-02T10:00:00Z');
    const cd = event.getCountdown(nowAfter);
    assert.strictEqual(cd.state, 'expired');
    assert.strictEqual(cd.isExpired, true);

    // Selecting sold out tier fails
    const selectRes = event.selectTier('t1', 1);
    assert.strictEqual(selectRes.success, false);

    // Submitting RSVP without selected tickets fails
    const rsvpRes = event.submitRsvp({ name: 'Late Attendee', email: 'late@domain.com' });
    assert.strictEqual(rsvpRes.success, false);
    assert.ok(rsvpRes.errors.tickets);
  });

  test('Pairwise 7: Multi-tier ticket selection + capacity decrement + SVG barcode pass rendering', () => {
    const event = new OpenEventsCore({
      title: 'Full Stack Summit',
      location: 'Metro Center',
      tiers: [
        { id: 'early', name: 'Early Bird', priceCents: 4900, capacity: 20, soldCount: 18 },
        { id: 'vip', name: 'VIP Pass', priceCents: 14900, capacity: 10, soldCount: 2 },
      ],
    });

    // Select 2 Early Bird (takes last 2 remaining) and 1 VIP
    assert.strictEqual(event.selectTier('early', 2).success, true);
    assert.strictEqual(event.selectTier('vip', 1).success, true);

    const submitRes = event.submitRsvp({
      name: 'Ada Lovelace',
      email: 'ada@computing.org',
      company: 'Analytic Engine Co',
    });
    assert.strictEqual(submitRes.success, true);

    // Verify capacity decremented
    const earlyTier = event.getTier('early');
    assert.strictEqual(earlyTier.soldCount, 20);
    assert.strictEqual(earlyTier.remaining, 0);
    assert.strictEqual(earlyTier.isSoldOut, true);

    // Verify attendee pass structure
    const pass = submitRes.pass;
    assert.strictEqual(pass.attendee.name, 'Ada Lovelace');
    assert.strictEqual(pass.totalCents, 4900 * 2 + 14900); // 24700 cents ($247.00)
    assert.ok(pass.barcodeSvg.includes('<svg'));

    // Verify printable pass HTML rendering
    const passHtml = generatePassHtml(pass, 'USD');
    assert.ok(passHtml.includes('Full Stack Summit'));
    assert.ok(passHtml.includes('Ada Lovelace'));
    assert.ok(passHtml.includes('$247.00'));
    assert.ok(passHtml.includes('Present this barcode at the venue check-in desk'));
  });

  /* ==========================================================================
     PAIRWISE COMBINATIONS: OPENFORMS (BRANCHING & VALIDATION)
     ========================================================================== */

  test('Pairwise 8: Multi-step form with conditional branching and cascading validation', () => {
    const forms = new OpenFormsCore({
      steps: [
        // Step 1: Customer Type
        {
          id: 'step-type',
          title: 'Account Type',
          fields: [{ id: 'accountType', type: 'text', required: true }],
        },
        // Step 2: Corporate Details (only visible if accountType === 'business')
        {
          id: 'step-business',
          title: 'Business Info',
          showIf: { field: 'accountType', operator: 'equals', value: 'business' },
          fields: [
            { id: 'taxId', type: 'text', required: true },
            { id: 'companyName', type: 'text', required: true },
          ],
        },
        // Step 3: Final Confirmation
        {
          id: 'step-confirm',
          title: 'Confirmation',
          fields: [{ id: 'terms', type: 'text', required: true }],
        },
      ],
    });

    // Case A: Select 'individual' -> Step 2 should be skipped entirely
    forms.setFieldValue('accountType', 'individual');
    assert.strictEqual(forms.isStepActive(1), false); // step-business is inactive

    const activeSteps = forms.getActiveSteps();
    assert.strictEqual(activeSteps.length, 2); // only step-type and step-confirm
    assert.deepStrictEqual(activeSteps.map(s => s.step.id), ['step-type', 'step-confirm']);

    // Advance from Step 1 -> jumps directly to Step 3
    const next1 = forms.nextStep();
    assert.strictEqual(next1.success, true);
    assert.strictEqual(forms.getCurrentStep().id, 'step-confirm');

    // Case B: Change to 'business' -> Step 2 becomes active
    forms.prevStep();
    forms.setFieldValue('accountType', 'business');
    assert.strictEqual(forms.isStepActive(1), true);

    const next2 = forms.nextStep();
    assert.strictEqual(next2.success, true);
    assert.strictEqual(forms.getCurrentStep().id, 'step-business');

    // Step 2 validation blocks until taxId and companyName are filled
    const next3 = forms.nextStep();
    assert.strictEqual(next3.success, false);
    assert.ok(next3.errors.taxId);
    assert.ok(next3.errors.companyName);

    forms.setFieldValue('taxId', 'US-991823');
    forms.setFieldValue('companyName', 'Acme Global');
    const next4 = forms.nextStep();
    assert.strictEqual(next4.success, true);
    assert.strictEqual(forms.getCurrentStep().id, 'step-confirm');
  });

  await testAsync('Pairwise 9: Dual submission mode (Netlify URL-encoded vs Webhook JSON with simulated file)', async () => {
    const dummyFile = { name: 'spec.pdf', size: 1024 * 50, type: 'application/pdf' };
    const uploaded = await simulateFileUpload(dummyFile);

    const forms = new OpenFormsCore({
      id: 'quote-application',
      mode: 'netlify',
      steps: [
        {
          id: 's1',
          fields: [
            { id: 'clientName' },
            { id: 'budget' },
            { id: 'attachment' },
          ],
        },
      ],
      initialData: {
        clientName: 'Sarah Connor',
        budget: '25000',
        attachment: uploaded,
      },
    });

    // 1. Netlify URL-encoded check
    const netlifyPayload = forms.serializePayload();
    assert.ok(netlifyPayload instanceof URLSearchParams);
    assert.strictEqual(netlifyPayload.get('form-name'), 'quote-application');
    assert.strictEqual(netlifyPayload.get('clientName'), 'Sarah Connor');
    assert.ok(netlifyPayload.get('attachment').includes('spec.pdf'));

    // 2. Switch to Webhook mode
    forms.mode = 'webhook';
    const webhookPayload = forms.serializePayload();
    assert.strictEqual(webhookPayload.formName, 'quote-application');
    assert.strictEqual(webhookPayload.data.clientName, 'Sarah Connor');
    assert.strictEqual(webhookPayload.data.attachment.name, 'spec.pdf');
    assert.ok(webhookPayload.timestamp);
  });

  /* ==========================================================================
     PAIRWISE COMBINATIONS: OPENBLOG (MARKDOWN & SEARCH & SHARING)
     ========================================================================== */

  test('Pairwise 10: Markdown ingestion + frontmatter parsing + tag frequency + live multi-token search', () => {
    const rawPost1 = `---
title: "Securing Node.js APIs Against Injection"
tags: [security, nodejs, backend]
author: "Security Team"
date: "2028-02-15"
---
# Securing APIs
Learn how to disarm SQL injection and XSS in modern endpoints.
\`\`\`javascript
const safe = sanitizeInput(userInput);
\`\`\``;

    const rawPost2 = `---
title: "Modern React State Management"
tags: [frontend, react, javascript]
author: "Frontend Team"
date: "2028-03-01"
---
# React State
A guide to hooks and signals in user interfaces.`;

    const blog = new OpenBlogCore();
    blog.loadMarkdown(rawPost1);
    blog.loadMarkdown(rawPost2);

    // 1. Tag frequency map
    const tags = blog.getTags();
    assert.strictEqual(tags[0].name, 'all');
    assert.strictEqual(tags[0].count, 2);
    assert.ok(tags.some(t => t.name === 'security' && t.count === 1));

    // 2. Filter by tag 'security' and search multi-token 'node injection'
    const filterRes = blog.filterPosts({ tag: 'security', query: 'node injection' });
    assert.strictEqual(filterRes.posts.length, 1);
    assert.strictEqual(filterRes.posts[0].title, 'Securing Node.js APIs Against Injection');

    // 3. Highlighted matches contain <mark> tags
    const post = filterRes.posts[0];
    assert.ok(post._titleHighlight.includes('<mark class="open-blog-highlight">Node</mark>'));
    assert.ok(post._titleHighlight.includes('<mark class="open-blog-highlight">Injection</mark>'));

    // 4. Parsed HTML contains slugified header and formatted code block
    assert.ok(post.html.includes('<h1 id="securing-apis">Securing APIs</h1>'));
    assert.ok(post.html.includes('class="open-blog-code"'));

    // 5. Reading time estimation
    assert.strictEqual(post.readingTime.minutes, 1);
  });

  test('Pairwise 11: Markdown XSS attack disarming combined with social share generation', () => {
    const rawAttack = `---
title: "XSS Defense Guide <script>alert('pwned')</script>"
slug: "xss-defense-guide"
---
Click here: [Payload](javascript:alert(1))
<img src="x" onerror="stealCookies()">
Safe text remains.`;

    const blog = new OpenBlogCore({ baseUrl: 'https://convertix.studio/blog' });
    const post = blog.loadMarkdown(rawAttack);

    // Verify XSS disarmed in parsed HTML
    assert.ok(!post.html.includes('<script>'));
    assert.ok(!post.html.includes('javascript:'));
    assert.ok(!post.html.includes('onerror'));

    // Verify social share URLs use sanitized post slug and clean title
    const shareUrl = blog.getShareUrl(post);
    assert.strictEqual(shareUrl, 'https://convertix.studio/blog?post=xss-defense-guide');

    const socialLinks = blog.sharePost ? blog.getShareUrl(post) : '';
    assert.ok(shareUrl.startsWith('https://convertix.studio/blog'));
  });

  stats.duration = Date.now() - stats.startTime;

  console.log(`\n\x1b[1mTier 3 Execution Summary:\x1b[0m`);
  console.log(`  Total:  \x1b[1m${stats.total}\x1b[0m`);
  console.log(`  Passed: \x1b[32m\x1b[1m${stats.passed}\x1b[0m`);
  console.log(`  Failed: \x1b[31m\x1b[1m${stats.failed}\x1b[0m`);
  console.log(`  Time:   ${stats.duration}ms\n`);

  return stats;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runTier3().then(res => {
    process.exit(res.failed > 0 ? 1 : 0);
  });
}
