# opensource-web-suite

OpenSuite — 5 zero-dependency, production-ready developer micro-libraries & web components (OpenBook, OpenForms, OpenStore, OpenBlog, Ope...

![CI](https://github.com/zbirali52-art/opensource-web-suite/actions/workflows/ci.yml/badge.svg) ![License](https://img.shields.io/badge/License-MIT-yellow.svg) ![Stack](https://img.shields.io/badge/Stack-JavaScript-blue)

## Problem & Use Case

OpenSuite — 5 zero-dependency, production-ready developer micro-libraries & web components (OpenBook, OpenForms, OpenStore, OpenBlog, Ope... Built and maintained by `zbirali52-art` as a focused, production-oriented tool — see the architecture and original notes below for the exact workflow it serves.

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
  structure.test.mjs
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

1. **Zero External Runtime Dependencies**: 100% vanilla modern JavaScript / Web APIs (`customElements.define

<!-- truncated in generated header pass -->
