# OpenSource Web Suite (OpenSuite)

> **Zero-dependency, production-ready developer micro-libraries & web components.**  
> Drop-in, zero-subscription open-source alternatives to proprietary platforms:  
> **OpenBook** (Wix Bookings) • **OpenForms** (Typeform) • **OpenStore** (Shopify) • **OpenBlog** (WordPress) • **OpenEvents** (Eventbrite).

[![License: MIT](https://img.shields.io/badge/License-MIT-emerald.svg)](LICENSE)
[![Zero Runtime Dependencies](https://img.shields.io/badge/Dependencies-0_Runtime-blue.svg)](package.json)
[![Standard Web Components](https://img.shields.io/badge/Web_Components-Custom_Elements_v1-purple.svg)](https://developer.mozilla.org/en-US/docs/Web/API/Web_components)
[![Dual Distribution](https://img.shields.io/badge/Distribution-ESM%20%7C%20CJS%20%7C%20CDN-orange.svg)](dist/)
[![TypeScript Declarations](https://img.shields.io/badge/TypeScript-Full_.d.ts_Included-3178c6.svg)](dist/index.d.ts)

---

## Architecture & Design Tenets

```
                   ┌─────────────────────────────────────────┐
                   │               OpenSuite                 │
                   └───────────────────┬─────────────────────┘
                                       │
        ┌──────────────┬───────────────┼───────────────┬──────────────┐
        ▼              ▼               ▼               ▼              ▼
   <open-book>   <open-forms>    <open-store>    <open-blog>    <open-events>
   (Scheduling)    (Wizards)      (E-Commerce)    (Publishing)    (Ticketing)
        │              │               │               │              │
        ▼              ▼               ▼               ▼              ▼
  OpenBookCore  OpenFormsCore   OpenStoreCore   OpenBlogCore   OpenEventsCore
 (Headless JS)  (Headless JS)   (Headless JS)   (Headless JS)  (Headless JS)
        │              │               │               │              │
        ▼              ▼               ▼               ▼              ▼
 ┌─────────────┐┌─────────────┐ ┌─────────────┐ ┌─────────────┐┌─────────────┐
 │ Timezone    ││ Validation  │ │ Integer-Cent│ │ GFM Parser  ││ Real-Time   │
 │ RFC 5545 ics││ Conditionals│ │ CouponEngine│ │ Multi-Token ││ Countdowns  │
 │ G-Cal Sync  ││ Netlify/FACE│ │ Stripe / WA │ │ Live Search ││ SVG Barcode │
 └─────────────┘└─────────────┘ └─────────────┘ └─────────────┘└─────────────┘
```

1. **Zero External Runtime Dependencies**: 100% vanilla modern JavaScript / Web APIs (`customElements.define`, `ShadowRoot`, `Intl.DateTimeFormat`, `Blob`, `URL`, `FormData`, `ElementInternals`). No external CDN scripts, no npm runtime dependencies.
2. **Dual-Layer Architecture**: Headless pure-JS core logic decoupled from DOM for 100% Node.js programmatic testability, wrapped in ergonomic custom HTML elements.
3. **Dual Distribution Modes**: Standalone `<script src="...">` drop-in auto-registering custom elements immediately, plus npm package structure with ESM, CJS, and TypeScript `.d.ts` declaration files.
4. **Zero Console Errors**: Pure client-side operation with resilient error handling and graceful fallbacks.

---

## Quickstart

### Mode 1: Direct Script Tag Drop-In (Zero Build Tools)

Include the standalone bundle in any standard HTML file. All 5 custom elements are registered immediately with zero bundler setup:

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>OpenSuite Demo</title>
  <!-- Load the complete OpenSuite bundle (311KB uncompressed, ~48KB gzip) -->
  <script src="dist/open-suite.js"></script>
</head>
<body>
  <!-- OpenBook: Scheduling -->
  <open-book currency="$" timezone="UTC"></open-book>

  <!-- OpenForms: Multi-Step Lead Wizard -->
  <open-forms submission-mode="webhook" submission-url="/api/lead"></open-forms>

  <!-- OpenStore: E-Commerce Catalog & Cart -->
  <open-store currency="USD" whatsapp="+1234567890"></open-store>

  <!-- OpenBlog: Markdown Publishing Engine -->
  <open-blog></open-blog>

  <!-- OpenEvents: Real-Time Ticketing & RSVP -->
  <open-events event-date="2028-12-31T20:00:00Z"></open-events>
</body>
</html>
```

Or load individual component scripts standalone:
```html
<script src="dist/open-book.js"></script>
<script src="dist/open-forms.js"></script>
<script src="dist/open-store.js"></script>
<script src="dist/open-blog.js"></script>
<script src="dist/open-events.js"></script>
```

---

### Mode 2: npm Package (ESM & CommonJS)

Install via npm:
```bash
npm install open-suite
```

#### ES Modules (Modern Bundlers, Vite, Next.js, Webpack)
```javascript
import { 
  OpenBook, OpenBookCore,
  OpenForms, OpenFormsCore,
  OpenStore, OpenStoreCore,
  OpenBlog, OpenBlogCore,
  OpenEvents, OpenEventsCore 
} from 'open-suite';

// Headless programmatic usage in Node.js or browser
const store = new OpenStoreCore({
  products: [
    { id: 'prod_1', name: 'Premium Espresso', priceCents: 450, category: 'Beverages' }
  ]
});
store.addToCart('prod_1', 2);
console.log('Subtotal:', store.getSubtotalCents()); // 900 cents ($9.00)
```

Subpath imports are fully supported via package export maps:
```javascript
import { OpenBookCore } from 'open-suite/book';
import { OpenStoreCore, CouponEngine } from 'open-suite/store';
```

#### CommonJS (Legacy Node.js)
```javascript
const { OpenStoreCore, OpenBookCore } = require('open-suite');

const bookCore = new OpenBookCore({ startHour: 9, endHour: 17 });
const slots = bookCore.calculateSlots('2028-06-15');
console.log('Available slots:', slots.length);
```

---

## Component Guides & API Tables

### 1. OpenBook (`<open-book>`)
*Drop-in replacement for Wix Bookings, Calendly, and Acuity.*

#### Features
- Service catalog with price, duration, and descriptions
- Date picker and available time slot calculator with interval and buffer stepping
- Native `Intl.DateTimeFormat` timezone conversion (zero external libraries)
- 1-click RFC 3986 Google Calendar synchronization URL
- RFC 5545 compliant `.ics` offline calendar file export (CRLF, 75-octet line folding)
- WhatsApp confirmation booking deep link with rich markdown formatting

#### Attributes & Properties
| Attribute | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `services` | `string` (JSON) | Built-in | JSON array of services `{ id, name, durationMinutes, priceCents }` |
| `selected-service` | `string` | First service | Active service ID |
| `selected-date` | `string` | Today | Selected ISO date string (`YYYY-MM-DD`) |
| `selected-slot` | `string` | `""` | Selected time slot string (`HH:MM`) |
| `timezone` | `string` | Local Intl | Timezone identifier (e.g. `America/New_York`, `UTC`) |
| `start-hour` | `number` | `9` | Business day start hour (0–23) |
| `end-hour` | `number` | `17` | Business day end hour (0–23) |
| `slot-interval` | `number` | `30` | Interval between slots in minutes |
| `buffer` | `number` | `0` | Buffer time between appointments in minutes |
| `currency` | `string` | `"$"` | Currency symbol for display |
| `whatsapp` | `string` | `""` | Destination WhatsApp phone number in E.164 format |
| `render-mode` | `string` | `"shadow"` | DOM mode (`"shadow"` or `"light"`) |

#### Custom Events
- `open-book:service-change`: Dispatched when selected service changes. `detail: { serviceId, service }`
- `open-book:slot-change`: Dispatched when slot is selected. `detail: { date, slot }`
- `open-book:submit`: Dispatched on confirmed booking. `detail: { bookingId, details, googleCalendarUrl, icsContent }`

---

### 2. OpenForms (`<open-forms>`)
*Drop-in replacement for Typeform, Jotform, and Google Forms.*

#### Features
- Multi-step wizard state machine with back/forward transitions
- Accessible progress indicator with ARIA live recalculation
- Zero-dependency validation engine (`required`, `email`, `phone`, `min/max`, `regex`)
- Dynamic condition branching (`showIf`, `skipIf` based on prior field responses)
- Simulated file drag-and-drop with Base64 capture and progress simulation
- Form-Associated Custom Element (FACE) support with native `ElementInternals`
- Triple submission modes: Netlify Forms URL-encoded, Webhook JSON POST, WhatsApp

#### Attributes & Properties
| Attribute | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `steps` | `string` (JSON) | Built-in | JSON array of step and field definitions |
| `current-step` | `number` | `0` | Active step index (0-based) |
| `submission-mode` | `string` | `"netlify"` | Submission destination (`"netlify"`, `"webhook"`, `"whatsapp"`) |
| `submission-url` | `string` | `""` | Endpoint for webhook POST submissions |
| `whatsapp-phone` | `string` | `""` | Phone number for WhatsApp message serialization |
| `render-mode` | `string` | `"shadow"` | DOM mode (`"shadow"` or `"light"`) |

#### Custom Events
- `open-forms:step-change`: Dispatched on wizard navigation. `detail: { currentStep, totalSteps, percentage }`
- `open-forms:field-change`: Dispatched on field input. `detail: { fieldId, value, isValid }`
- `open-forms:submit`: Dispatched on form completion. `detail: { formData, serializedPayload, mode }`

---

### 3. OpenStore (`<open-store>`)
*Drop-in replacement for Shopify Storefronts, Snipcart, and WooCommerce.*

#### Features
- Searchable product catalog with instant category pills and price sorting
- Shopping cart state with persistent localStorage / sessionStorage support
- Strict integer-cent arithmetic preventing IEEE-754 decimal rounding errors
- Coupon discount engine with percentage and fixed discounts, minimum subtotal thresholds, and zero-floor clamping
- Formatted WhatsApp order message deep link and Stripe line-items payload generator
- Built-in printable digital receipt modal

#### Attributes & Properties
| Attribute | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `products` | `string` (JSON) | Built-in | JSON array of products `{ id, name, priceCents, category }` |
| `currency` | `string` | `"USD"` | Currency code for `Intl.NumberFormat` |
| `whatsapp` | `string` | `""` | Store WhatsApp number for 1-click chat orders |
| `storage` | `string` | `"local"` | Persistence store (`"local"`, `"session"`, `"none"`) |
| `render-mode` | `string` | `"shadow"` | DOM mode (`"shadow"` or `"light"`) |

#### Custom Events
- `open-store:cart-update`: Dispatched on item addition/removal/update. `detail: { items, count, subtotalCents, totalCents }`
- `open-store:coupon-applied`: Dispatched when coupon is accepted. `detail: { code, discountCents, totalCents }`
- `open-store:checkout`: Dispatched on order placement. `detail: { orderReference, items, totalCents, receiptHtml }`

---

### 4. OpenBlog (`<open-blog>`)
*Drop-in replacement for WordPress, Ghost, and Medium.*

#### Features
- Static markdown publication engine (ingests inline markdown, JSON manifest, or remote fetch)
- Built-in zero-dependency GitHub Flavored Markdown (GFM) parser (H1–H6 with slugified IDs, tables, code blocks with 1-click copy, task lists)
- Zero-dependency XSS sanitization disarming raw `<script>` and `javascript:` URIs
- 250ms debounced live search across title, tags, and content with `<mark>` highlight rendering
- Dynamic tag frequency calculation and tag filtering pills
- Deterministic reading time calculation (~200 wpm)
- Native Web Share API integration with fallbacks to Twitter/X, LinkedIn, WhatsApp, and Clipboard

#### Attributes & Properties
| Attribute | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `src` | `string` | `""` | Remote URL to fetch markdown or JSON posts manifest |
| `posts` | `string` (JSON) | Built-in | Array of blog post objects `{ slug, title, content, tags }` |
| `active-tag` | `string` | `"all"` | Currently selected tag filter |
| `active-slug` | `string` | `""` | Slug of the post currently open in detail view |
| `view` | `string` | `"list"` | Display state (`"list"` or `"detail"`) |
| `render-mode` | `string` | `"shadow"` | DOM mode (`"shadow"` or `"light"`) |

#### Custom Events
- `open-blog:post-select`: Dispatched when post card is clicked. `detail: { slug, post }`
- `open-blog:search-change`: Dispatched when search query updates. `detail: { query, resultsCount }`
- `open-blog:tag-change`: Dispatched when active tag filter changes. `detail: { tag }`

---

### 5. OpenEvents (`<open-events>`)
*Drop-in replacement for Eventbrite, Lu.ma, and Ticketmaster.*

#### Features
- Monotonic real-time countdown timer (days, hours, minutes, seconds) with auto-transition on expiration
- Multi-tier ticketing (Early Bird, General Admission, VIP) with real-time seat tracking and price summation
- Attendee RSVP registration form with name, email, and phone validation
- Dual calendar integration: 1-click Google Calendar URL + RFC 5545 `.ics` file download
- Digital Code 39 SVG barcode ticket pass preview with `@media print` styling

#### Attributes & Properties
| Attribute | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `event-date` | `string` | `""` | Target ISO date string (`YYYY-MM-DDTHH:mm:ssZ`) |
| `event-title` | `string` | `"Summit"`| Display title of the event |
| `location` | `string` | `""` | Venue name or virtual link |
| `tiers` | `string` (JSON) | Built-in | JSON array of ticket tiers `{ id, name, priceCents, remaining }` |
| `currency` | `string` | `"USD"` | Currency code |
| `render-mode` | `string` | `"shadow"` | DOM mode (`"shadow"` or `"light"`) |

#### Custom Events
- `open-events:countdown-tick`: Dispatched every second with remaining time. `detail: { days, hours, minutes, seconds, expired }`
- `open-events:tier-change`: Dispatched when tier or quantity is adjusted. `detail: { tierId, quantity, totalCents }`
- `open-events:rsvp-submit`: Dispatched on registration. `detail: { attendeeId, passData, passHtml }`

---

## Theming & Styling Contract

All 5 web components support comprehensive CSS custom properties for seamless theming across light, dark, and custom palettes:

```css
:root {
  /* Global OpenSuite CSS Variables */
  --open-book-primary: #10b981;
  --open-book-bg: #03050c;
  --open-book-surface: #0a0e1c;
  --open-book-text: #f8fafc;
  --open-book-radius: 14px;

  --open-forms-primary: #6366f1;
  --open-store-primary: #10b981;
  --open-blog-primary: #8b5cf6;
  --open-events-primary: #ec4899;
}
```

Use `render-mode="light"` on any component to bypass Shadow DOM encapsulation for host styling with Tailwind CSS, Bootstrap, or custom stylesheets.

---

## Verification & Automated Test Suite

Run the full programmatic test harness across all 4 tiers:
```bash
node tests/run-all.js
```

Or run individual tiers:
```bash
node tests/run-all.js --tier=1  # Tier 1: Feature Coverage (140 tests)
node tests/run-all.js --tier=2  # Tier 2: Boundary & Corner Cases (140 tests)
node tests/run-all.js --tier=3  # Tier 3: Pairwise Combinations
node tests/run-all.js --tier=4  # Tier 4: Real-World Workloads
```

---

## License

Permissive [MIT License](LICENSE) © 2026 OpenSuite Contributors. Free for commercial and open-source usage.
