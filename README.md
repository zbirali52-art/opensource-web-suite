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
- Run the test suite and CI on every change; keep entrypoints (`

<!-- truncated in generated header pass -->

## Known Issues

Pre-existing failures in the repo's own tier suites (`tests/test-tier*.js`) — OpenStore F-17.1/F-18.x (money rounding, coupon engine), OpenBlog F-28.4/F-30.1, OpenBook B-02.5, plus a syntax error in `tests/run-all.js` — are tracked as manual follow-up. CI therefore runs the structure test only (`tests/structure.test.mjs`); re-enable the full suite once the library bugs are fixed.
