# Veyro — Delivery plan

Breakdown of the development into lots, numbered in the recommended order. Requirement identifiers (`FEED-04`...) refer to the [specifications](specifications.md); technical choices are those of [architecture.md](architecture.md), [development.md](development.md) and [deployment.md](deployment.md). This plan adds no requirement.

## Conventions

- One lot = one branch from `develop` named `<type>/<description>`, merged through one or more pull requests. A lot is done once merged into `develop`.
- Definition of done, for every lot: ESLint, `nuxt typecheck` and every Vitest project green locally and in CI; the lot's Playwright scenarios green once the E2E job exists (lot 7); test titles cite requirement identifiers; every new environment variable added to `.env.example`; every document made stale updated in the same lot.
- Size is relative: S is a small pull request, M a standard one, L should be split into several pull requests.
- A production release is a pull request from `develop` to `main`. When the first one happens is decision D1.

## Dependencies

```mermaid
flowchart LR
  L0[0 Foundations] --> L1[1 Shared core]
  L1 --> L2[2 Database]
  L2 --> L3[3 Aggregator engine]
  L3 --> L4[4 API sources]
  L2 --> L5[5 Feed API]
  L5 --> L6[6 HTTP hardening]
  L0 --> L7[7 App shell]
  L1 --> L8[8 Client storage]
  L5 --> L9[9 Feed engine]
  L8 --> L9
  L7 --> L10[10 Feed screen]
  L9 --> L10
  L6 --> L11[11 PWA]
  L10 --> L11
  L2 --> L12[12 Search]
  L10 --> L12
  L12 --> L13[13 History, Favorites]
  L11 --> L14[14 Sources, Preferences, About]
  L2 --> L15[15 Production pipeline]
```

Lot 16 (platform QA) depends on every other lot.

After lot 1, the server track (lots 2 to 6) and the client track (lots 7 and 8) are independent and can run in parallel. Lots 3 and 4 (aggregator) are off the critical path of the feed: the seeder of lot 2 feeds lots 5 to 11. They come early in the recommended order because the 18 real sources are the main technical risk and real articles make the feed screen review meaningful; moving them after lot 11 gets the feed in hand sooner, at the cost of reviewing it on fake articles only.

## Lots

### Lot 0 — Foundations

Depends on: nothing. Size: M.

- `develop` branch created from `main` and pushed.
- Nuxt 4 skeleton: `ssr: false`, `app/` as source directory, Nitro `node-server` preset, auto-imports disabled (`imports.autoImport: false`, explicit component imports, `nitro.imports: false`), strict tsconfigs for the client, `shared/`, the server and the configuration files, TypeScript `~6.0`, `engines.node` set to `>=22`.
- ESLint: `@nuxt/eslint` composed with the typescript-strict rules adapted to the three roots and to `tests/`, `vue/no-v-html` as an error.
- Vitest with the `unit` and `app` projects; `integration` comes with lot 2.
- Docker dev: `Dockerfile.dev`, `docker-compose.yml` with the `dev` profile (`db`, `app-dev`, `develop.watch`), `.dockerignore`, `.env.example`, `server/validation/env.ts`.
- CI: `checks.inc.yml` (`audit`, `lint`, `test`) and `checks.flow.yml`, actionlint.
- `README.md` with the quick start in its first lines, and the project's agent instructions.

Done when: `docker compose --profile dev up --build --watch` serves an empty page with hot reload, and the checks are green on a pull request to `develop`.

Your action: protect `main` and `develop` with the `checks` workflow required, once it has run at least once (GitHub only offers checks it has already seen).

### Lot 1 — Shared domain core

Depends on: 0. Size: M.

- `shared/catalog/`: the 18 sources of section 4 and the 6 themes, with the identifiers `dev`, `security`, `ai`, `oss`, `infra`, `news` (`news` is already used by the API contract); visibility computation (PREF-02 to PREF-06, SRC-01, SRC-06).
- `shared/text/normalize.ts` and whole-word excluded keyword matching (PREF-05).
- `shared/text/url.ts`: URL cleaning, deduplication key, identifier (ART-03, ART-04).
- `shared/validation/api.ts` and the inferred types: `ArticleDto`, feed request and response, search parameters and response, cursor `v1`, error body.

Tests: the same identifier for every variant of a URL, on real-world cases; "Java" hides "Java 21" but not "JavaScript"; case and accents; visibility by source, language and theme; the schemas enforce the contract's limits (3,000 `exclude` entries, 100 entries per preference list, 50 keywords of 1 to 50 characters).

### Lot 2 — Database, insertion and seeder

Depends on: 1. Size: M.

- Drizzle schema for `articles` and `source_states`, first migration (`unaccent` extension, `CHECK` constraints, indexes), `server/db/client.ts`, `server/migrate.ts` run by `app-dev` before Nitro listens.
- Insert function shared by the aggregator and the seeder: one transaction per source, `ON CONFLICT (id) DO NOTHING`, `match_text`, `search_vector` with the `french` or `english` configuration (ART-03, P-03).
- `GET /api/health` (200 or 503) and the JSON error format.
- Seeder `npm run db:seed` as specified in [development.md](development.md#seeder), with titles of 20 to 150 characters and excerpts of 0 to 500, the content ranges of the feed brief.
- Vitest `integration` project: real PostgreSQL in `app-dev`, `postgres:18-alpine` service in CI.

Tests: a duplicate URL is ignored and the first source kept; `search_vector` is filled; `/api/health` returns 503 when the database is down; the seeder refuses `NODE_ENV=production`.

Done when: a wiped volume is rebuilt by restarting `app-dev`, and the seeder populates the database.

### Lot 3 — Aggregator engine and RSS/Atom sources

Depends on: 2. Size: L.

- `server/aggregator/main.ts`: croner, collection at startup and at `0 * * * *` UTC, purge at `0 3 * * *` Europe/Paris, protection against overlapping runs, `--once` option (AGG-01, AGG-03).
- Fetch policy: HTTPS only, at most 5 redirects, 15 s timeout, 5 MiB body, `User-Agent` carrying `PUBLIC_URL`, conditional requests, 4 sources in parallel and never two concurrent requests to the same host, response table of the architecture (backoff, `Retry-After` capped at 24 h), `source_states` updates (P-05, AGG-02, AGG-04).
- Item normalization: tags stripped, entities decoded, excerpt cut at 500 characters on a whole word, date clamped, URL normalized, non-`http(s)` links rejected (ART-01, ART-02).
- `rss` and `atom` adapters, `server/validation/feeds.ts`; an invalid item is skipped and counted.
- `server/sources/registry.ts` with the 15 RSS and Atom sources, including the Journal du Hacker discussion link (SRC-05) and the mismatched formats of The Register and The Verge (SRC-04).
- One JSON log line per source; `aggregator-dev` service waiting for `app-dev` to be healthy.

Tests: each adapter against a real response recorded per source in `tests/fixtures/sources/`; the fetch policy against a local HTTP stub, never against the real sources (timeout, redirects, 304, 429 with `Retry-After`, oversized body, backoff); purge (integration).

Done when: `aggregator-dev` collects the 15 sources, the next run sends conditional requests, and a failing source does not affect the others.

### Lot 4 — API sources

Depends on: 3. Size: S.

- `hn-algolia`, `lobsters` and `forem` adapters, `server/validation/apis.ts`, their registry entries.
- Filters: Hacker News score of at least 250 within 72 hours (SRC-02), DEV Community at least 50 reactions over 3 days (SRC-03); external link plus discussion link, and an item without an external link points to its discussion page (SRC-05).

Tests: each adapter against its recorded fixture; an Ask HN item has no separate discussion link.

Done when: all 18 sources are collected.

### Lot 5 — Feed API

Depends on: 2. Size: L.

- `POST /api/feed`: validation, `asOf` set by the server on the first request, eligible set (`collected_at <= asOf`, visible sources, excluded keywords in SQL, `exclude`), phase 1 weighted shuffle, phase 2 in reverse chronological order, both phases within a single page, keyset cursor `v1`, pages of 50, `Cache-Control: no-store` (FEED-03 to FEED-07, PREF-06, SRC-06).
- Errors `invalid_request`, `invalid_cursor`, `payload_too_large`, `internal_error`, `unavailable`.
- Raw SQL rows validated by `server/validation/rows.ts`. Neither the body nor the preferences are logged (P-02).

Tests: the mandatory feed cases of [development.md](development.md#vitest) (no duplicate and no gap across pages, phase transition within a page, stable order for a given `seed` and `asOf`, `exclude`, articles collected after `asOf` absent, SQL and TypeScript keyword parity), plus a statistical check of the 24-hour half-life.

### Lot 6 — HTTP hardening

Depends on: 5. Size: S.

- Rate limiting middleware: fixed one-minute window per IP address, last `X-Forwarded-For` entry, 60 requests on `/api/feed`, 30 on `/api/search`, 429 with `Retry-After`, `/api/health` exempt (NFR-01).
- Headers on every response: CSP, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `X-Robots-Tag`; `robots.txt` disallowing everything (ABOUT-03); cache headers per path type; 128 KiB body limit.

Tests: window and reset, client-supplied `X-Forwarded-For` entries ignored, headers present on the shell, the assets and the API.

### Lot 7 — App shell and design foundation

Depends on: 0. Size: L.

- Tailwind CSS 4 through `@tailwindcss/vite`, entry point `app/assets/css/main.css`: DESIGN.md tokens in `@theme`, Tailwind's default colors, radii, shadows and breakpoints reset, light and dark through `prefers-color-scheme`; native CSS where utilities fall short ([architecture.md](architecture.md#styling)).
- Archivo self-hosted (variable woff2, Latin and Latin Extended subsets, weights 400 and 600); Lucide icons (ISC licence, 24 grid, round caps, stroke set to 1.75) bundled at build time, plus the custom Feed icon; logo cleaned of its editor attributes (NFR-03).
- Layout: tab bar below 1024 px (Feed, Search, Favorites, History, More), 240 px sidebar from 1024 px, the seven routes as placeholders, focus ring, selection color (NAV-01).
- Primitives: primary, action and step buttons, non-blocking notice.
- @nuxtjs/i18n: `no_prefix`, `fr` and `en`, browser detection with fallback to `en`, French typographic spacing, dates in the interface language and the browser's time zone (I18N-01 to I18N-03, PREF-08).
- Playwright with the `android`, `ios` and `desktop` projects; `e2e` job in `checks.inc.yml` (production build, migrations, seeder).

Decision at the start: the mobile "More" tab, a page or a sheet; the feed brief does not settle it. Settled by the project owner (2026-12-11): a sheet, with the French tab labels Flux, Recherche, Favoris, Historique, Plus.

Tests (E2E): every page reachable from every other at the three breakpoints, in both languages.

### Lot 8 — Client storage

Depends on: 1. Size: M.

- `app/storage/`: IndexedDB database `veyro`, version 1 (`session`, `queue`, `seen`, `history`, `favorites`) through `idb`; preferences `veyro:preferences` version 1 and the iOS banner flag in localStorage (P-01, PREF-01 to PREF-05).
- `app/validation/storage.ts`: every read validated, an invalid record discarded with `console.warn`, invalid preferences replaced by the defaults.
- Bounds: reserve of 200, history of 500 with moves to the top, seen articles pruned 90 days after publication, favorites unbounded; `ArticleSnapshot` carries the source name so that it outlives the source (HIST-02, HIST-03, HIST-06, NFR-04, SRC-06).
- Shared reactive preferences composable.

Tests (`app` project, fake-indexeddb): corrupted records discarded, bounds, an article seen again moves to the top without duplicate, defaults (a source or theme added to the catalog is active).

### Lot 9 — Feed engine

Depends on: 5, 8. Size: L.

- Singleton composable, no store library: a session starts on a cold start with network (new `seed`, reserve replaced), first page then background fill up to 200, refill below 100, client-side filtering of phase 2 (FEED-01 to FEED-03, FEED-11).
- `exclude`: the 3,000 most recent seen articles of the recent window; preferences sent with feed requests only (PREF-07).
- Seen after 2,000 ms as the current article, paused on `visibilitychange`, written to `seen` and `history`, removed from the reserve, kept in memory so the user can go back (FEED-07, FEED-08).
- A preference change filters the reserve without a new session (FEED-15); the position is kept across pages (NAV-02).
- States: offline cold start on the reserve (FEED-02), end (FEED-12), offline with automatic resume (FEED-13), no visible source (FEED-14), server error with Retry (FEED-16), rate limited with the delay (NFR-01), `invalid_cursor` starting a new session.
- API client validating responses with `shared/validation/api.ts`.

Tests (`app` project, mocked API): every lifecycle transition and every state above, timer paused in the background, refill threshold, a phase 2 page entirely filtered out.

### Lot 10 — Feed screen

Depends on: 7, 9. Size: L.

- Cover template of DESIGN.md: band of one or two fields (2 : 1), title at a fixed position, rule, date, excerpt cut at the last full line, `lang` attribute of the source; state covers on the neutral band; rate limiting notice.
- Navigation: scroll snapping, `overscroll-behavior-y: contain`, one article per wheel gesture, arrow keys and Page Up/Down, Previous and Next buttons, only the current article and its neighbours in the DOM, `prefers-reduced-motion` (FEED-09, FEED-10).
- Article actions, reused by every list: open the original or the discussion in a new tab, marking the article seen and adding it to the history; favorite toggle storing a local copy, with `navigator.storage.persist()` on the first one; share through Web Share, then the clipboard with a notice, then a selectable field (ART-05 to ART-08, FAV-06).
- Finish: Impeccable finish review against the feed brief's direction contract, then DESIGN.md refreshed from the built app, as its PRE-BUILD note requires.

Tests (E2E): swipe to the next and previous article; article seen after 2 seconds; end screen and Refresh; keyboard and wheel navigation on desktop; share falling back to copy.

### Lot 11 — PWA and offline

Depends on: 6, 10. Size: M.

- @vite-pwa/nuxt `generateSW`: shell prerendered (`/`) and precached with the assets, messages, fonts and icons; `navigateFallback` except `/api/`; no caching of `/api`; no `skipWaiting` (PWA-01, PWA-03).
- Manifest and icons derived from the logo, iOS meta tags.
- The prerendered shell, served as a static file, carries the SHA-256 hashes of its inline scripts in its `script-src`: the renderer plugin of lot 6 covers only the shells rendered on request.

Tests (E2E): cold start offline reading the reserve (FEED-02, PWA-02); no CSP violation in the console.

### Lot 12 — Search

Depends on: 2, 10. Size: L.

- `GET /api/search`: union of the `french` and `english` parses with `unaccent`, `ts_rank_cd` then date, filters by sources, language and themes through the catalog, catalog sources only, pages of 20 up to page 25 (SEARCH-01 to SEARCH-05, SRC-06).
- Page: query of 2 to 200 characters sent after 300 ms or on submit, combinable filters, loading on scroll up to 500 results, no-result message, "connection required" message offline (SEARCH-06 to SEARCH-08).
- List row component of DESIGN.md, reused by lot 13: cartouches, title linking to the original, Favorite, and the More actions button with its overflow menu (Share, Discussion) (ART-05).

Decision at the start: design brief of the list pages (Search, History, Favorites); the list row and its overflow menu are already set in DESIGN.md.

Tests: French and English stemming, accents, syntax (phrase, exclusion, `or`), a title match outranks an excerpt match, filters, preferences ignored (integration); "connection required" offline (E2E).

### Lot 13 — History and Favorites

Depends on: 12. Size: M.

- History: most recently seen first, Clear all after confirmation without touching the seen articles, no individual deletion, readable offline (HIST-01 to HIST-07).
- Favorites: most recently added first, removal through the article's favorite button, Clear all after confirmation, export `veyro-favorites-YYYY-MM-DD.json`, import merged without duplicates with a summary, invalid file rejected with nothing written (FAV-01 to FAV-05).
- Confirmation dialog, the overlaid panel still provisional in DESIGN.md.

Tests: import merge and invalid file without any write (`app` project); seen article listed in the history, export then import (E2E).

### Lot 14 — Sources, Preferences and About

Depends on: 11. Size: M.

- Sources: catalog with root URL, access type, language, themes, switch, "hidden by your preferences" note, offline (SRCP-01 to SRCP-04).
- Preferences: article languages, themes, excluded keywords (1 to 50 characters, 50 at most, duplicates ignored), interface language, Install button when the browser offers it, iOS instructions and first-launch banner (PREF-01 to PREF-05, PREF-08, PWA-04).
- About: publisher, contact, host, privacy note, credited sources (ABOUT-01, ABOUT-02).

Decision at the start: design brief of these three pages. Blocked by D2 for the About content.

Tests: keyword validation (`app` project); switching the interface language (E2E).

### Lot 15 — Production pipeline and first deployment

Depends on: 0 and 2 technically; its place in the order follows decision D1. Size: M.

- `Dockerfile.prod` multi-stage, `build:node` with esbuild (`dist/aggregator.mjs`, `dist/migrate.mjs`), `prod` profile (`app-prod` on `127.0.0.1`, `aggregator-prod`, healthchecks, log rotation, `init: true`), `image` job in the checks.
- `publish.inc.yml`, `deploy.inc.yml`, `release.flow.yml` (guard, monthly schedule, `workflow_dispatch`, `release` concurrency group), `docker/login-action` pinned by commit SHA.
- `apache.conf`, the actual copy from the server.

Your actions: the steps of [First deployment](deployment.md#first-deployment) (DNS and TLS, virtual host, deployment user and key, `DEPLOY_PATH`, GitHub secrets) and the actual `apache.conf`.

Done when: a push to `main` deploys, `app-prod` and `db` are healthy, and the aggregator logs show the first collection (NFR-02).

Done on 2026-12-11: `https://veyro.dev-it.app` deployed by the `release` workflow.

### Lot 16 — Platform QA and accessibility

Depends on: every other lot. Size: M.

- Manual pass on Android Chrome, iOS and iPadOS Safari (browser and installed app), desktop Chrome and Edge, current and previous versions (PLAT-01).
- WCAG 2.2 AA audit as set in PRODUCT.md, affordance audit, fixes.
- DESIGN.md refreshed from the complete app.

Audits of 2026-12-11: [WCAG 2.2 AA](audits/wcag-2026-12-11.md), three failures fixed (page titles, the cover on short screens, the action row at 320 px), axe-core run on every page in the E2E tests; [affordance](audits/ui-affordance-2026-12-11.md), touch targets brought to 44 px. Settled by the project owner (2026-12-11): on a short screen the cover title shrinks with the screen height, then is cut with an ellipsis, inside a compact cover below 500 px of height; the Favorite button of list rows stays icon-only; external links get no ↗ indicator; the About credits take 44 px rows. Remaining: the manual pass on real devices, [platforms](audits/platforms-2026-12-11.md).

## Decisions to make

| ID  | Decision                                                                                                                 | Needed before                                 |
| --- | ------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------- |
| D1  | Scope and timing of the first production release. Settled: option A, first release on 2026-12-11 after lots 0 to 14. | Lot 15.                                       |
| D2  | About content: publisher identity or the non-professional statement, means of contact, host name, address and phone. Settled: a private individual publishing on a non-professional basis, named, with a contact e-mail and the publication director; the host, Hostinger International Ltd, with its address and its contact e-mail, since it publishes no phone number (ABOUT-01 amended accordingly) (2026-12-11). | Lot 14, and the first public deployment.      |
| D3  | Design briefs of the pages other than the feed. Settled: the "More" tab, a sheet; the list pages, Search, History and Favorites (`.impeccable/surfaces/app-pages-search-vue.md`); Sources, Preferences and About (`.impeccable/surfaces/app-pages-sources-vue.md`) (2026-12-11). | Lot 14.                                       |

Options for D1:

- A. A single release once lots 0 to 14 are done, lot 15 last. Production never shows an incomplete app; the VPS, Apache, secrets and deployment chain are exercised for the first time at the end, where any failure delays the whole release.
- B. Feed first: release after lot 11, with lot 15 and the About page pulled forward, then one release per following lot. Real use of the feed weeks earlier; until lots 12 to 14 land, favorites and history are recorded but cannot be viewed, and preferences cannot be changed (every source visible).
- C. Walking skeleton: lot 15 right after lot 2 (`/api/health` and an empty shell in production), then a release after each lot. The deployment chain is validated first; production serves an empty or partial app for weeks.

ABOUT-01 is the site's legal notice (publisher and host). Options B and C put the site online before lot 14: the About page, and therefore D2, must come before their first deployment.

## Traceability

| Requirements                                                     | Lots          |
| ---------------------------------------------------------------- | ------------- |
| P-01                                                             | 8             |
| P-02                                                             | 5, 9          |
| P-03                                                             | 2             |
| P-04, P-05, AGG-01 to AGG-06, SRC-04, ART-02                     | 3             |
| SRC-01, ART-04                                                   | 1             |
| SRC-02, SRC-03                                                   | 4             |
| SRC-05                                                           | 3, 4          |
| SRC-06                                                           | 1, 5, 8, 12   |
| ART-01                                                           | 1, 3          |
| ART-03                                                           | 1, 2          |
| ART-05                                                           | 10, 12        |
| ART-06 to ART-08, FAV-06                                         | 10            |
| NAV-01                                                           | 7             |
| NAV-02, FEED-01 to FEED-03, FEED-08, FEED-11                     | 9             |
| FEED-04 to FEED-07                                               | 5, 9          |
| FEED-09, FEED-10                                                 | 10            |
| FEED-12 to FEED-16                                               | 9, 10         |
| SEARCH-01 to SEARCH-08                                           | 12            |
| HIST-01 to HIST-07                                               | 8, 13         |
| FAV-01 to FAV-05                                                 | 13            |
| SRCP-01 to SRCP-04                                               | 14            |
| PREF-01 to PREF-05                                               | 8, 14         |
| PREF-06                                                          | 1, 5, 9       |
| PREF-07                                                          | 9             |
| PREF-08                                                          | 7, 14         |
| PWA-01, PWA-03                                                   | 11            |
| PWA-02                                                           | 9, 11, 12, 13 |
| PWA-04                                                           | 14            |
| I18N-01 to I18N-03                                               | 7             |
| ABOUT-01, ABOUT-02                                               | 14            |
| ABOUT-03                                                         | 6             |
| PLAT-01, PLAT-02                                                 | 7, 16         |
| NFR-01                                                           | 6, 9, 10      |
| NFR-02                                                           | 15            |
| NFR-03                                                           | 6, 7, 11      |
| NFR-04                                                           | 8             |
