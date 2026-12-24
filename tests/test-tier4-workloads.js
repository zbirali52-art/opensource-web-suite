/**
 * OpenSource Web Suite — Test Suite: Tier 4
 * Real-World Application Scenarios (Realistic End-to-End User Workloads)
 * Pure Node.js with zero external dependencies (using node:assert/strict).
 */

import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

// OpenBook imports
import { OpenBookCore } from '../src/book/core.js';
import { parseLocalToUtc, getTimezoneParts } from '../src/book/timezone.js';

// OpenForms imports
import { OpenFormsCore, simulateFileUpload } from '../src/forms/core.js';

// OpenStore imports
import { OpenStoreCore } from '../src/store/core.js';

// OpenEvents imports
import { OpenEventsCore } from '../src/events/core.js';

// OpenBlog imports
import { OpenBlogCore } from '../src/blog/core.js';

export async function runTier4() {
  const stats = {
    name: 'Tier 4: Real-World Application Workloads',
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

  console.log(`\n\x1b[1m\x1b[32m============================================================\x1b[0m`);
  console.log(`\x1b[1m\x1b[32m RUNNING TIER 4: REAL-WORLD APPLICATION WORKLOADS\x1b[0m`);
  console.log(`\x1b[1m\x1b[32m============================================================\x1b[0m\n`);

  /* ==========================================================================
     WORKFLOW 1: COMPLETE E-COMMERCE STORE CHECKOUT JOURNEY
     ========================================================================== */

  test('Workload 1.1: Customer searches catalog, filters category, and views in-stock products', () => {
    const store = new OpenStoreCore({
      currency: 'USD',
      products: [
        { id: 'kb1', name: 'Pro Wireless Mechanical Keyboard', category: 'keyboards', price: 129.99, inStock: true, stock: 15, tags: ['wireless', 'rgb', 'pro'] },
        { id: 'kb2', name: 'Compact 60% Keyboard', category: 'keyboards', price: 79.99, inStock: true, stock: 5, tags: ['compact'] },
        { id: 'mat1', name: 'Topographic Desk Mat', category: 'accessories', price: 29.99, inStock: true, stock: 25, tags: ['mat', 'desk'] },
        { id: 'cable1', name: 'Custom Coiled Aviator Cable', category: 'accessories', price: 34.50, inStock: false, stock: 0, tags: ['cable'] },
      ],
    });

    // 1. Search for "pro"
    const searchPro = store.filterProducts({ search: 'pro' });
    assert.strictEqual(searchPro.length, 1);
    assert.strictEqual(searchPro[0].id, 'kb1');

    // 2. Filter accessories that are in stock
    const inStockAccessories = store.filterProducts({ category: 'accessories', inStockOnly: true });
    assert.strictEqual(inStockAccessories.length, 1);
    assert.strictEqual(inStockAccessories[0].id, 'mat1');
  });

  test('Workload 1.2: Customer builds cart with options, adjusts quantities, applies coupon, and qualifies for free shipping', () => {
    const store = new OpenStoreCore({
      currency: 'USD',
      taxRate: 0.0825, // 8.25% state & local tax
      shippingRules: { standardCents: 1200, freeThresholdCents: 15000 }, // $12 flat, free at $150
      coupons: [
        { code: 'LEVELUP10', type: 'percent', value: 10, minSubtotalCents: 10000 },
      ],
      products: [
        { id: 'kb1', name: 'Mechanical Keyboard', priceCents: 12000, inStock: true, stock: 10 },
        { id: 'mat1', name: 'Desk Mat', priceCents: 3000, inStock: true, stock: 20 },
      ],
    });

    // 1. Add 1 Keyboard with switch option { switch: 'tactile' }
    store.addItem('kb1', 1, { switch: 'tactile' });
    assert.strictEqual(store.getItemCount(), 1);
    assert.strictEqual(store.getSubtotalCents(), 12000); // $120.00

    // 2. Add 1 Desk Mat { color: 'Dark' }
    store.addItem('mat1', 1, { color: 'Dark' });
    assert.strictEqual(store.getItemCount(), 2);
    assert.strictEqual(store.getSubtotalCents(), 15000); // $150.00

    // 3. Apply 10% coupon: 10% of 15000 = 1500 cents ($15.00)
    const couponRes = store.applyCoupon('LEVELUP10');
    assert.strictEqual(couponRes.success, true);
    assert.strictEqual(store.getDiscountCents(), 1500);

    // Net subtotal: 15000 - 1500 = 13500 cents ($135.00)
    // Note: Net subtotal $135 < $150 threshold, so shipping is $12.00 (1200 cents)
    assert.strictEqual(store.getShippingCents(), 1200);

    // 4. Customer adds 1 more Desk Mat to push net subtotal above $150 for free shipping!
    store.addItem('mat1', 1, { color: 'Dark' });
    // Subtotal: 12000 + (3000 * 2) = 18000 cents ($180.00)
    assert.strictEqual(store.getSubtotalCents(), 18000);
    // Discount: 10% of 18000 = 1800 cents ($18.00)
    assert.strictEqual(store.getDiscountCents(), 1800);
    // Net Subtotal: 18000 - 1800 = 16200 cents ($162.00)
    assert.strictEqual(store.getNetSubtotalCents(), 16200);

    // Now Net Subtotal ($162) >= $150 threshold => Free shipping!
    assert.strictEqual(store.getShippingCents(), 0);

    // Tax (8.25% of 16200) = 1336.5 -> 1337 cents ($13.37)
    assert.strictEqual(store.getTaxCents(), 1337);

    // Total: 16200 + 0 + 1337 = 17537 cents ($175.37)
    assert.strictEqual(store.getTotalCents(), 17537);
    assert.strictEqual(store.getCartState().totalFormatted, '$175.37');
  });

  test('Workload 1.3: Customer completes checkout via WhatsApp and generates digital receipt', () => {
    const store = new OpenStoreCore({
      currency: 'USD',
      whatsapp: '15552345678',
      products: [
        { id: 'kb1', name: 'Mechanical Keyboard', priceCents: 12000, inStock: true },
      ],
    });
    store.addItem('kb1', 1);

    const customer = {
      name: 'Jordan Belfort',
      email: 'jordan@wallstreet.com',
      address: '100 Wall St, New York, NY',
    };

    // 1. WhatsApp Order URL
    const waUrl = store.getWhatsAppCheckoutUrl(undefined, customer, 'Deliver after 5 PM');
    assert.ok(waUrl.startsWith('https://wa.me/15552345678?text='));
    const waText = decodeURIComponent(waUrl);
    assert.ok(waText.includes('Jordan Belfort'));
    assert.ok(waText.includes('100 Wall St'));
    assert.ok(waText.includes('Deliver after 5 PM'));

    // 2. Printable Digital Receipt HTML
    const receiptHtml = store.generateReceiptHtml(customer, 'Deliver after 5 PM', 'Tech Haven Store');
    assert.ok(receiptHtml.includes('Tech Haven Store'));
    assert.ok(receiptHtml.includes('Jordan Belfort'));
    assert.ok(receiptHtml.includes('$120.00'));
    assert.ok(receiptHtml.includes('window.print()'));
  });

  /* ==========================================================================
     WORKFLOW 2: HEALTHCARE / SALON APPOINTMENT BOOKING JOURNEY
     ========================================================================== */

  test('Workload 2.1: Patient browses services, checks month availability, and selects 45-min consultation', () => {
    const book = new OpenBookCore({
      timezone: 'America/New_York',
      services: [
        { id: 'clean', title: 'Comprehensive Teeth Cleaning', duration: 45, price: 95 },
        { id: 'whitening', title: 'Laser Teeth Whitening', duration: 60, price: 250 },
        { id: 'checkup', title: 'Oral Health Exam & X-Ray', duration: 30, price: 65 },
      ],
      blockedDates: [0, 6], // Weekends closed
      pastSlotFiltering: false,
    });

    assert.strictEqual(book.getServices().length, 3);
    assert.strictEqual(book.selectService('clean'), true);
    assert.strictEqual(book.getSelectedService().duration, 45);

    // Inspect month availability for June 2028 (30 days)
    const monthMatrix = book.getAvailableDatesInMonth(2028, 6, 'clean');
    assert.strictEqual(monthMatrix.length, 30);
    // June 3, 2028 is Saturday -> available: false
    assert.strictEqual(monthMatrix[2].available, false);
    // June 5, 2028 is Monday -> available: true
    assert.strictEqual(monthMatrix[4].available, true);
  });

  test('Workload 2.2: Patient selects date, inspects slots with 15-min buffer, and books 14:00 appointment', () => {
    const book = new OpenBookCore({
      timezone: 'America/New_York',
      startHour: 9,
      endHour: 17,
      slotInterval: 45,
      buffer: 15, // 45m duration + 15m buffer = 60m steps
      blockedSlots: { '2028-06-15': ['12:00'] }, // 12:00 lunch hour blocked
      pastSlotFiltering: false,
      services: [{ id: 'clean', title: 'Comprehensive Teeth Cleaning', duration: 45, price: 95 }],
    });

    book.selectDate('2028-06-15');
    const slots = book.getSlots('2028-06-15', 'clean');
    // Total 8 hours: 09:00, 10:00, 11:00, (12:00 blocked), 13:00, 14:00, 15:00, 16:00 => 7 slots
    assert.strictEqual(slots.length, 7);
    assert.ok(slots.some(s => s.time === '14:00'));

    book.selectSlot('14:00');
    book.setClientInfo({
      name: 'Eleanor Vance',
      email: 'eleanor@hillhouse.org',
      phone: '+1-555-432-1098',
      notes: 'Sensitive gums',
    });

    const summary = book.getBookingSummary();
    assert.strictEqual(summary.time, '14:00');
    assert.strictEqual(summary.endTime, '14:45');
    // 14:00 EDT = 18:00 UTC
    assert.strictEqual(summary.utcIsoStart, '2028-06-15T18:00:00.000Z');
    assert.strictEqual(summary.utcIsoEnd, '2028-06-15T18:45:00.000Z');
  });

  test('Workload 2.3: Patient exports Google Calendar URL and RFC 5545 .ics with strict CRLF and character escaping', () => {
    const book = new OpenBookCore({
      timezone: 'America/New_York',
      services: [{ id: 'clean', title: 'Comprehensive Teeth Cleaning', duration: 45, price: 95, location: 'Apex Dental Care, NY' }],
    });
    book.selectDate('2028-06-15');
    book.selectSlot('14:00');
    book.setClientInfo({
      name: 'Eleanor Vance',
      email: 'eleanor@hillhouse.org',
      notes: 'Sensitive gums; check x-ray',
    });

    // 1. Google Calendar URL
    const gCal = new URL(book.generateGoogleCalendarUrl());
    assert.strictEqual(gCal.searchParams.get('text'), 'Comprehensive Teeth Cleaning');
    assert.strictEqual(gCal.searchParams.get('dates'), '20280615T180000Z/20280615T184500Z');
    assert.ok(gCal.searchParams.get('details').includes('Eleanor Vance'));

    // 2. RFC 5545 .ics payload
    const ics = book.generateIcs();
    assert.ok(ics.includes('BEGIN:VCALENDAR\r\n'));
    assert.ok(ics.includes('SUMMARY:Comprehensive Teeth Cleaning\r\n'));
    assert.ok(ics.includes('DESCRIPTION:Service: Comprehensive Teeth Cleaning (45 mins)\\n'));
    assert.ok(ics.includes('LOCATION:Apex Dental Care\\, NY\r\n'));
    assert.ok(ics.includes('END:VCALENDAR\r\n'));
  });

  /* ==========================================================================
     WORKFLOW 3: MULTI-STEP LEAD INTAKE & ENTERPRISE QUOTE APPLICATION
     ========================================================================== */

  test('Workload 3.1: Client starts intake wizard, validates contact step, and advances to scope step', () => {
    const forms = new OpenFormsCore({
      id: 'enterprise-quote-wizard',
      steps: [
        {
          id: 'step-contact',
          title: 'Contact Information',
          fields: [
            { id: 'name', type: 'text', required: true },
            { id: 'email', type: 'email', required: true },
            { id: 'phone', type: 'tel', required: true },
          ],
        },
        {
          id: 'step-project',
          title: 'Project Scope',
          fields: [{ id: 'projectType', type: 'text', required: true }],
        },
        {
          id: 'step-enterprise',
          title: 'Enterprise Architecture Specifications',
          showIf: { field: 'projectType', operator: 'equals', value: 'enterprise' },
          fields: [
            { id: 'serverCount', type: 'number', min: 1, required: true },
            { id: 'compliance', type: 'text', required: true },
          ],
        },
        {
          id: 'step-upload',
          title: 'Architecture Brief Upload',
          fields: [{ id: 'briefFile', required: false }],
        },
      ],
    });

    assert.strictEqual(forms.getProgress().percentage, 25);

    // Attempting nextStep with missing fields fails
    const failNext = forms.nextStep();
    assert.strictEqual(failNext.success, false);
    assert.ok(failNext.errors.name);
    assert.ok(failNext.errors.email);

    // Provide valid contact info
    forms.setFieldValue('name', 'Marcus Aurelius');
    forms.setFieldValue('email', 'marcus@rome.gov');
    forms.setFieldValue('phone', '+1-555-019-9988');

    const passNext = forms.nextStep();
    assert.strictEqual(passNext.success, true);
    assert.strictEqual(forms.currentStepIndex, 1);
  });

  await testAsync('Workload 3.2: Client selects enterprise project, completes dynamically branched step, and simulates file upload', async () => {
    const forms = new OpenFormsCore({
      id: 'enterprise-quote-wizard',
      mode: 'webhook',
      endpoint: 'https://api.convertix.studio/webhook/intake',
      steps: [
        {
          id: 'step-contact',
          fields: [
            { id: 'name', type: 'text', required: true },
            { id: 'email', type: 'email', required: true },
            { id: 'phone', type: 'tel', required: true },
          ],
        },
        {
          id: 'step-project',
          fields: [{ id: 'projectType', type: 'text', required: true }],
        },
        {
          id: 'step-enterprise',
          showIf: { field: 'projectType', operator: 'equals', value: 'enterprise' },
          fields: [
            { id: 'serverCount', type: 'number', min: 1, required: true },
            { id: 'compliance', type: 'text', required: true },
          ],
        },
        {
          id: 'step-upload',
          fields: [{ id: 'briefFile', required: false }],
        },
      ],
      initialData: {
        name: 'Marcus Aurelius',
        email: 'marcus@rome.gov',
        phone: '+1-555-019-9988',
      },
    });

    // Advance to Step 2
    forms.goToStep(1);
    forms.setFieldValue('projectType', 'enterprise');
    const toStep3 = forms.nextStep();
    assert.strictEqual(toStep3.success, true);
    assert.strictEqual(forms.getCurrentStep().id, 'step-enterprise');

    // Fill Enterprise Specifications
    forms.setFieldValue('serverCount', 50);
    forms.setFieldValue('compliance', 'HIPAA & SOC2 Type II');
    const toStep4 = forms.nextStep();
    assert.strictEqual(toStep4.success, true);
    assert.strictEqual(forms.getCurrentStep().id, 'step-upload');

    // Simulate file attachment
    const fakeFile = {
      name: 'cloud_migration_architecture.pdf',
      size: 1024 * 850, // 850 KB
      type: 'application/pdf',
    };
    const uploadRes = await simulateFileUpload(fakeFile);
    assert.strictEqual(uploadRes.status, 'uploaded');
    forms.setFieldValue('briefFile', uploadRes);

    // Verify progress at final step is 100%
    assert.strictEqual(forms.getProgress().percentage, 100);

    // Submit form and verify serialized payload
    const submitRes = await forms.submit();
    assert.strictEqual(submitRes.success, true);
    assert.strictEqual(submitRes.payload.data.projectType, 'enterprise');
    assert.strictEqual(submitRes.payload.data.serverCount, 50);
    assert.strictEqual(submitRes.payload.data.briefFile.name, 'cloud_migration_architecture.pdf');
  });

  /* ==========================================================================
     WORKFLOW 4: TECH CONFERENCE TICKETING & ATTENDEE ADMISSION PASS JOURNEY
     ========================================================================== */

  test('Workload 4.1: Attendee checks countdown, selects multi-tier tickets, and verifies totals', () => {
    const futureDate = new Date(Date.now() + 14 * 24 * 3600 * 1000); // 14 days in future
    const event = new OpenEventsCore({
      title: 'Global Web Architecture Summit 2028',
      location: 'Moscone Convention Center, San Francisco, CA',
      startDateTime: futureDate,
      tiers: [
        { id: 'early', name: 'Early Bird Pass', priceCents: 4900, capacity: 50, soldCount: 45 }, // 5 left
        { id: 'standard', name: 'General Admission', priceCents: 9900, capacity: 200, soldCount: 50 },
        { id: 'vip', name: 'VIP All-Access Pass', priceCents: 19900, capacity: 25, soldCount: 10 },
      ],
    });

    // 1. Inspect live countdown
    const cd = event.getCountdown();
    assert.strictEqual(cd.state, 'upcoming');
    assert.strictEqual(cd.days, 13); // ~13 days and 23 hours
    assert.ok(cd.isUpcoming);

    // 2. Select 1 Early Bird and 2 VIP tickets
    assert.strictEqual(event.selectTier('early', 1).success, true);
    assert.strictEqual(event.selectTier('vip', 2).success, true);

    // Total: 4900 + (19900 * 2) = 44700 cents ($447.00)
    assert.strictEqual(event.getTotalTicketCount(), 3);
    assert.strictEqual(event.getTotalCents(), 44700);
    assert.strictEqual(event.getTicketingState().totalFormatted, '$447.00');
  });

  test('Workload 4.2: Attendee registers RSVP, decrements tier capacity, generates SVG barcode pass, and downloads ICS', () => {
    const futureDate = new Date(Date.now() + 14 * 24 * 3600 * 1000);
    const event = new OpenEventsCore({
      title: 'Global Web Architecture Summit 2028',
      location: 'Moscone Convention Center, San Francisco, CA',
      startDateTime: futureDate,
      tiers: [
        { id: 'early', name: 'Early Bird Pass', priceCents: 4900, capacity: 50, soldCount: 49 }, // exactly 1 left
      ],
    });

    event.selectTier('early', 1);

    const rsvpRes = event.submitRsvp({
      name: 'Linus Torvalds',
      email: 'linus@kernel.org',
      company: 'Linux Foundation',
      customFields: { badgePronouns: 'he/him' },
    });

    assert.strictEqual(rsvpRes.success, true);

    // Early Bird tier should now be completely SOLD OUT
    const earlyTier = event.getTier('early');
    assert.strictEqual(earlyTier.soldCount, 50);
    assert.strictEqual(earlyTier.remaining, 0);
    assert.strictEqual(earlyTier.isSoldOut, true);

    // Attendee pass generated
    const pass = rsvpRes.pass;
    assert.strictEqual(pass.attendee.name, 'Linus Torvalds');
    assert.strictEqual(pass.totalCents, 4900);
    assert.ok(pass.barcodeSvg.includes('<svg'));

    // RFC 5545 .ics schedule download
    const icsContent = event.getIcsContent();
    assert.ok(icsContent.includes('Global Web Architecture Summit 2028'));
    assert.ok(icsContent.includes('Moscone Convention Center'));
  });

  /* ==========================================================================
     WORKFLOW 5: STATIC TECHNICAL BLOG PUBLISHING & SEARCH DISCOVERY ENGINE
     ========================================================================== */

  test('Workload 5.1: Author publishes articles with YAML frontmatter, tags, tables, and fenced code blocks', () => {
    const post1 = `---
title: "Zero-Dependency Architecture in Modern Web Apps"
tags: [architecture, web, javascript]
author: "Zab"
date: "2028-04-01"
summary: "Why zero-dependency micro-libraries dominate modern enterprise performance."
---
# Zero-Dependency Architecture
Modern browsers have evolved native capabilities that replace legacy heavy frameworks.

| Feature | Legacy CDN | OpenSuite |
| :--- | :---: | :---: |
| Dependencies | 15+ Packages | 0 |
| Bundle Size | > 500 KB | < 25 KB |

\`\`\`javascript
import { OpenStoreCore } from 'open-suite';
const store = new OpenStoreCore();
\`\`\``;

    const post2 = `---
title: "Advanced GFM Markdown Parsing Techniques"
tags: [markdown, javascript, web]
author: "Zab"
date: "2028-04-10"
summary: "How to parse GitHub Flavored Markdown in vanilla JS with full XSS security."
---
# GFM Parser
Learn how regex tokenization produces clean HTML output without external dependencies.`;

    const post3 = `---
title: "Event-Driven Web Components with Shadow DOM"
tags: [webcomponents, architecture, javascript]
author: "Convertix Team"
date: "2028-04-15"
summary: "Composing custom elements with isolated Shadow DOM and composed bubbling events."
---
# Web Components
Deep dive into ElementInternals and Form-Associated Custom Elements (FACE).`;

    const blog = new OpenBlogCore();
    blog.loadMarkdown(post1);
    blog.loadMarkdown(post2);
    blog.loadMarkdown(post3);

    assert.strictEqual(blog.posts.length, 3);

    // Verify tag frequency map
    const tags = blog.getTags();
    assert.strictEqual(tags[0].name, 'all');
    assert.strictEqual(tags[0].count, 3);
    const jsTag = tags.find(t => t.name === 'javascript');
    assert.strictEqual(jsTag.count, 3);
    const archTag = tags.find(t => t.name === 'architecture');
    assert.strictEqual(archTag.count, 2);
  });

  test('Workload 5.2: Reader searches multi-token query, calculates reading time, views article, and triggers share', async () => {
    const blog = new OpenBlogCore({
      baseUrl: 'https://convertix.studio/blog',
      posts: [
        {
          id: 'post-1',
          slug: 'zero-dependency-architecture',
          title: 'Zero-Dependency Architecture in Modern Web Apps',
          summary: 'Why zero-dependency micro-libraries dominate modern enterprise performance.',
          content: 'Modern browsers have evolved native capabilities that replace legacy heavy frameworks. ' + new Array(300).fill('performance').join(' '),
          tags: ['architecture', 'web'],
        },
        {
          id: 'post-2',
          slug: 'other-post',
          title: 'Unrelated Design Guide',
          content: 'Color theory and typography.',
          tags: ['design'],
        },
      ],
    });

    // 1. Search for "zero dependency"
    const searchResults = blog.search('zero dependency');
    assert.strictEqual(searchResults.length, 1);
    assert.strictEqual(searchResults[0].id, 'post-1');
    assert.ok(searchResults[0]._titleHighlight.includes('<mark class="open-blog-highlight">Zero-Dependency</mark>'));

    // 2. Open article
    assert.strictEqual(blog.openPost('zero-dependency-architecture'), true);
    const active = blog.getActivePost();
    assert.strictEqual(active.id, 'post-1');

    // 3. Verify reading time (300+ words = 2 min read)
    assert.strictEqual(active.readingTime.minutes, 2);

    // 4. Generate social share links
    const shareUrl = blog.getShareUrl(active);
    assert.strictEqual(shareUrl, 'https://convertix.studio/blog?post=zero-dependency-architecture');

    const shareRes = await blog.sharePost(active, 'copy');
    assert.strictEqual(shareRes.platform, 'copy');
    assert.strictEqual(shareRes.success, true);
  });

  stats.duration = Date.now() - stats.startTime;

  console.log(`\n\x1b[1mTier 4 Execution Summary:\x1b[0m`);
  console.log(`  Total:  \x1b[1m${stats.total}\x1b[0m`);
  console.log(`  Passed: \x1b[32m\x1b[1m${stats.passed}\x1b[0m`);
  console.log(`  Failed: \x1b[31m\x1b[1m${stats.failed}\x1b[0m`);
  console.log(`  Time:   ${stats.duration}ms\n`);

  return stats;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runTier4().then(res => {
    process.exit(res.failed > 0 ? 1 : 0);
  });
}
