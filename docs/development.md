# Veyro — Development

Local environment, code conventions, database and tests. The design is described in [architecture.md](architecture.md), production in [deployment.md](deployment.md).

## Getting started

Prerequisites: Docker with Compose 2.22 or later. A local Node 22 or later is only needed for the editor and for commands run outside a container.

```bash
cp .env.example .env
docker compose --profile dev up --build --watch
```

The app is served at `http://localhost:<PORT>` (3000 with `.env.example`). To populate the database with fake articles:

```bash
docker compose --profile dev exec app-dev npm run db:seed
```

## Environment variables

A single `.env` at the root, ignored by Git, copied from `.env.example`, which holds working dev values:

| Variable          | Dev value               | Purpose                                    |
| ----------------- | ----------------------- | ------------------------------------------ |
| `PORT`            | `3000`                  | Host port of the app.                      |
| `DB_PASSWORD`     | `veyro`                 | PostgreSQL password.                       |
| `NUXT_PUBLIC_URL` | `http://localhost:3000` | Included in the aggregator's `User-Agent`. |
| `IMAGE_REGISTRY`  | `docker.io/example`     | Used by the prod services only.            |
| `IMAGE_TAG`       | `local`                 | Used by the prod services only.            |

Compose interpolates the whole file regardless of the active profile: the variables of the prod services must exist in dev. No value has a fallback in the Docker files (`${VAR:-...}` is forbidden); every new variable is added to `.env.example` in the same change.

## Development services

| Service          | Image                | Command                               | Purpose                                                                                                                |
| ---------------- | -------------------- | ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `app-dev`        | `Dockerfile.dev`     | migrations, then `nuxt dev`           | SPA and API with hot reload. Published port: `${PORT}:3000`.                                                           |
| `aggregator-dev` | `Dockerfile.dev`     | `tsx watch server/aggregator/main.ts` | Real collection of the sources, at startup and then every hour. Waits until `app-dev` is healthy (migrations applied). |
| `db`             | `postgres:18-alpine` |                                       | Shared with the prod profile, named volume `db-data`, port not published.                                              |

- Hot reload through `develop.watch`: `sync` of `app/`, `server/`, `shared/`, `i18n/`, `public/`, `tests/`, `nuxt.config.ts`, `vitest.config.ts`, `eslint.config.js` and `drizzle.config.ts` into the container, `rebuild` on `package-lock.json` and `Dockerfile.dev`. Files are written inside the container, so the Nuxt dev server and `tsx watch` receive native file events, with no polling on a Windows or macOS host. A new top-level folder or configuration file needs its own `sync` entry.
- The HMR websocket goes through the dev server's port; no other port is published.
- `aggregator-dev` queries the real sources from the development machine, honoring the same intervals as in production. The seeder's fake articles and real articles coexist in the dev database. Its `develop.watch` syncs `server/` and `shared/`, and `tsx watch` restarts it on change; a restart polls only the sources whose `next_allowed_at` has passed, so `npm run aggregate` within the hour polls nothing.
- Database access: `docker compose --profile dev exec db psql -U veyro veyro`. To publish the Postgres port on the host, use a personal `docker-compose.override.yml` (ignored by Git).

## npm scripts

| Script           | Command                                                                             | Purpose                                           |
| ---------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------- |
| `dev`            | `nuxt dev --host 0.0.0.0`                                                           | Dev server (in `app-dev`).                        |
| `postinstall`    | `nuxt prepare`                                                                      | Generates `.nuxt/`: tsconfigs, ESLint config.     |
| `build`          | `nuxt build && npm run build:node`                                                  | Full production build.                            |
| `build:node`     | `server/aggregator/main.ts` and `server/migrate.ts` bundled by esbuild into `dist/` | Standalone bundles, no `node_modules` at runtime. |
| `typecheck`      | `nuxt typecheck`                                                                    | Type checking (vue-tsc).                          |
| `lint`           | `eslint .`                                                                          |                                                   |
| `test`           | `vitest run`                                                                        | Unit and integration tests.                       |
| `test:e2e`       | `playwright test`                                                                   | End-to-end tests.                                 |
| `db:generate`    | `drizzle-kit generate`                                                              | SQL migration from `server/db/schema.ts`.         |
| `db:migrate`     | `tsx server/migrate.ts`                                                             | Applies the migrations.                           |
| `db:seed`        | `tsx server/db/seed.ts`                                                             | Fake articles (dev only).                         |
| `aggregate`      | `tsx server/aggregator/main.ts --once`                                              | Runs one collection immediately, then exits.      |
| `aggregator:dev` | `tsx watch server/aggregator/main.ts`                                               | Command run by `aggregator-dev`.                  |

## TypeScript conventions

The project follows the typescript-strict skill, adapted to the constraints of Nuxt 4:

- Source roots: Nuxt mandates `app/` (client), `server/` (Nitro) and `shared/` (isomorphic) instead of a single `src/`. Each root has its own `types/` and `validation/`; this is the deliberate deviation from the skill.
- Auto-imports disabled: `imports.autoImport: false`, components imported explicitly, `nitro.imports: false`. Every import is written out, which makes the `import type` rule verifiable and lets the aggregator reuse the `server/` modules outside Nitro.
- Only `server/api/` and `server/middleware/` import h3 or Nitro.
- The skill's strict options are set in `nuxt.config.ts` by the hooks that generate the tsconfigs: Nuxt's `prepare:types` for the client, `shared/` and the configuration files, Nitro's `types:extend` for the server. The `typescript.tsConfig` and `nitro.typescript.tsConfig` options are not used: Nuxt and Nitro merge them with defu, which concatenates arrays such as `lib` and `types` with their defaults. The client and `shared/` follow the skill's "Vite app" column, the configuration files its "Node" column, plus the DOM libraries: the Playwright tests share their program, and the callbacks they hand to `page.evaluate()` run in the browser. The server uses `lib: ["es2024"]` and `types: ["node"]`, with `moduleResolution: "bundler"` because Nitro and esbuild bundle the server code; relative imports there therefore carry no `.js` extension.
- Tests are type-checked by the same tsconfigs, through their `include`: `tests/app/` with the client, `tests/unit/` and `tests/integration/` with the server.
- `typescript` is pinned to `~6.0`: it is the latest version within the range supported by typescript-eslint (`<6.1.0`). Moving to TypeScript 7 is blocked until typescript-eslint supports it.
- ESLint: the `@nuxt/eslint` configuration composed with the skill's rules (`recommendedTypeChecked` preset, bans on `any`, on assertions outside `validation/`, on `!`, on `enum` and on type declarations outside `types/`), with paths adapted to the three roots and to `tests/`. `vue/no-v-html` is set to error. An import of h3 or Nitro outside `server/api/` and `server/middleware/` is an error.
- Vue component prop types are declared in `app/types/`.

### Raw input

Zod is the source of truth for data formats; the corresponding types are declared in `*/types/` by inference and imported with `import type`.

| Input                                              | Read in                                            |
| -------------------------------------------------- | -------------------------------------------------- |
| Environment variables                              | `server/validation/env.ts`, once at startup        |
| Parsed RSS/Atom feeds                              | `server/validation/feeds.ts`                       |
| Source API responses                               | `server/validation/apis.ts`                        |
| API request bodies and parameters                  | `shared/validation/api.ts`, called by the handlers |
| API responses on the client side                   | `shared/validation/api.ts`, called by the client   |
| Feed cursor                                        | `shared/validation/api.ts`                         |
| localStorage, IndexedDB, favorites import file     | `app/validation/storage.ts`                        |
| Raw SQL results (`sql` outside the Drizzle schema) | `server/validation/rows.ts`                        |

Rows read through Drizzle's typed queries are not raw input.

## Database

- Schema: `server/db/schema.ts`. Every change goes through `npm run db:generate`, which writes an SQL migration to `server/db/migrations/`; the migration is committed together with the schema change. The first migration creates the `unaccent` extension; drizzle-kit does not manage extensions, so that statement was added by hand. Run `db:generate` on the host: `develop.watch` syncs one way, and a file generated inside `app-dev` never reaches the repository.
- Migrations are applied when `app-dev` and `app-prod` start, before the HTTP server starts listening. They are forward-only.
- To reset the dev database: `docker compose --profile dev down -v`, which deletes the `db-data` volume, then restart. This command only targets the local dev database; the production procedure is in [deployment.md](deployment.md).

### Seeder

`npm run db:seed`:

- refuses to run if `NODE_ENV` is `production`; in addition, neither `tsx` nor `@faker-js/faker` is present in the production image;
- empties the `articles` table, then inserts 600 articles spread across the 19 sources of the catalog;
- spreads publication dates over 90 days, about 40% of them within the last 72 hours, to exercise both phases of the feed;
- writes text in French or English depending on the language of the source;
- uses URLs of the form `https://example.com/<sourceId>/<slug>`, with discussion links on aggregator sources;
- gives a popularity from 0 to 999 to the articles of the five sources that expose one (ART-09), about 33 per source, enough for the feed to show their levels;
- goes through the same insert function as the aggregator, hence the same normalization, identifiers and `search_vector`.

## Tests

### Vitest

| Project       | Directory            | Environment                    | Contents                                                                                                                            |
| ------------- | -------------------- | ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| `unit`        | `tests/unit/`        | Node                           | Pure logic: URL and identifier normalization, text normalization, keywords, visibility, adapters run against fixtures, shuffle key. |
| `integration` | `tests/integration/` | Node, real PostgreSQL database | Feed and search queries, API handlers, insertion and purge.                                                                         |
| `app`         | `tests/app/`         | happy-dom, fake-indexeddb      | Feed composables, local storage, favorites import and export, interface language, messages and French spacing.                      |

- The fixtures `tests/fixtures/sources/<id>.xml|json` are real recorded responses, one per source.
- Integration tests run in `app-dev` (`docker compose --profile dev exec app-dev npm test`) or in CI against a PostgreSQL service container. Their global setup (`tests/integration/support/`) creates and migrates `<database>_test` on the server of `DATABASE_URL`; each test empties its tables first, and the files run one at a time. The development database is never touched. On the host, without a database, run `npx vitest run --project unit --project app`.
- Mandatory cases: no duplicate and no gap across the pages of a session; a phase transition within a single page; stable ordering for a given `seed` and `asOf`; exclusion through `exclude`; articles collected after `asOf` are absent; SQL / TypeScript keyword parity; the same identifier for every variant of a given URL; search sorting and filters; corrupted local records are discarded; a favorites import is merged without duplicates and an invalid file is rejected without any write.
- `describe` and `it` titles cite requirement IDs (`it('never repeats an article across pages (FEED-04)')`).

### Playwright

| Project   | Emulated device                                 |
| --------- | ----------------------------------------------- |
| `android` | Chromium, Pixel 7                               |
| `ios`     | WebKit, iPhone 15 (approximation of iOS Safari) |
| `desktop` | Chromium, desktop                               |

The `ios` project starts with the installation banner of the Feed already closed (`storageState`), as an installed app would: the banner would otherwise take room from the covers in every feed scenario. The banner scenario clears the storage of the site first.

Scenarios: every page reachable from every other at the compact, medium and expanded breakpoints, in both languages; swipe to the next and previous article; article marked seen after 2 seconds and present in the history; reading the reserve offline; end screen and Refresh; "connection required" message in search when offline; favorites export then import; share falling back to copy; switching the interface language; a source switched off and the note of the sources hidden by the preferences; adding, refusing and removing an excluded keyword; the Install button on a prompt of the browser (Chromium) and the installation banner of iOS Safari (WebKit); the legal notice of About; keyboard and mouse wheel navigation on desktop; no CSP violation in the console; the title of each page; no WCAG 2.2 AA violation found by axe-core (`@axe-core/playwright`) on every page, sheet and dialog, in both color schemes (`tests/e2e/accessibility.spec.ts`), and the cover on short screens (phone in landscape, desktop zoomed to 200 %) and on a 320 px screen. The scenarios that need the service worker (offline cold start, offline pages) run on the Chromium projects only: Playwright drives service workers in Chromium only.

The E2E environment is the production app (`npm run build`, then `node .output/server/index.mjs`) against a migrated database populated by the seeder. `playwright.config.ts` starts the server on port 3100 with `NODE_ENV=production`; `DATABASE_URL` and `PUBLIC_URL` come from the environment of the run. The tests live in `tests/e2e/`, as `*.spec.ts` files.

On the host, once: `npx playwright install chromium webkit` (add `--with-deps` on Linux). Then `npm run build` and `npm run test:e2e`, with `DATABASE_URL` and `PUBLIC_URL` set. The port of the dev database is not published on the host: the pages that call the API need a database the host can reach, except the feed, whose tests mock `POST /api/feed` (`tests/e2e/support/feed.ts`) to control its sessions, failures and delays, and to stay under its rate limit, and Search, whose tests mock `GET /api/search` (`tests/e2e/support/search.ts`) for the same reasons. The CI job `e2e` runs the whole chain against a PostgreSQL service container.

## Git

- `main` is production: every push to `main` is deployed, and the latest commit on `main` is rebuilt and redeployed on the 1st of every month ([monthly redeploy](deployment.md#monthly-redeploy)). `develop` is the integration branch.
- Working branches start from `develop`, are named `<type>/<description>`, and are merged back into it through a pull request. A production release is a pull request from `develop` to `main`.
- A pull request updates, in the same change, every document it makes stale.
- Commit messages follow the Conventional Commits format.
- `main` and `develop` are protected: a pull request is mandatory and the checks of the `checks` workflow are required.
