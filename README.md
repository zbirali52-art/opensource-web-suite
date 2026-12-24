# opensource-web-suite

OpenSuite — 5 zero-dependency, production-ready developer micro-libraries & web components (OpenBook, OpenForms, OpenStore, OpenBlog, OpenEvents).

![CI](https://github.com/zbirali52-art/opensource-web-suite/actions/workflows/ci.yml/badge.svg) ![License](https://img.shields.io/badge/License-MIT-yellow.svg) ![Stack](https://img.shields.io/badge/Stack-JavaScript-blue)

## Problem & Use Case

OpenSuite — 5 zero-dependency, production-ready developer micro-libraries & web components (OpenBook, OpenForms, OpenStore, OpenBlog, OpenEvents). Built and maintained by `zbirali52-art` as a focused, production-oriented tool — see the architecture and original notes below for the exact workflow it serves.

## Architecture & Features

- `.env.example`
- `.github`
- `.gitignore`
- `LICENSE`
- `README.md`
- `TEST_READY.md`
- `index.html`

```mermaid
flowchart LR
    User[User / Operator]
    envexample[.env.example]
    github[.github]
    gitignore[.gitignore]
    LICENSE[LICENSE]
    READMEmd[README.md]
    TESTREADYmd[TEST_READY.md]
    indexhtml[index.html]
    User --> envexample
    envexample --> github
    github --> gitignore
    gitignore --> LICENSE
    LICENSE --> READMEmd
    READMEmd --> TESTREADYmd
    TESTREADYmd --> indexhtml
```

## Tech Stack & Project Structure

- **Primary stack:** JavaScript
- **License:** MIT

```
.github/
  workflows/
    ci.yml
src/
  blog/
    core.js
    element.js
    parser.js
    share.js
  book/
    core.js
    element.js
    ics.js
    timezone.js
  events/
    calendar.js
    core.js
    element.js
    pass.js
  forms/
    core.js
    element.js
    submission.js
    validation.js
  store/
    core.js
    coupon.js
    element.js
    receipt.js
  index.js
tests/
  run-all.js
  test-tier1-features.js
  test-tier2-boundaries.js
  test-tier3-pairwise.js
  test-tier4-workloads.js
.env.example
.gitignore
index.html
LICENSE
package.json
README.md
TEST_READY.md
```

## Quick Start

```bash
npm install
cp .env.example .env   # fill in your values; never commit .env
node --test tests/   # run the test suite
```

## Configuration

All configuration is via environment variables. Copy `.env.example` to `.env` and fill in values — real secrets are never committed.

## Roadmap / Security Notes

- Keep dependencies pinned and environment-variable driven; rotate any credential that was ever committed.
- Run the test suite and CI on every change; keep entrypoints (`index.html`, `manifest.json`, deployment configs) intact.


## Original Project Documentation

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

Subpath i

<!-- truncated in generated header pass -->
