# AGENTS.md

## Overview

Veyro aggregates tech articles from 19 public sources on the server and shows them in a vertical feed, one article at a time, with all user data kept in the browser. Nuxt 4 SPA (`ssr: false`) and Nitro API in one service, PostgreSQL, strict TypeScript.

## Tech stack

- TypeScript is pinned to `~6.0`: typescript-eslint supports `<6.1.0` only. Do not move to TypeScript 7.
- Node 26 in the Docker images and in CI; `engines.node` is `>=22`.
- PostgreSQL 18 (`postgres:18-alpine`).

## Structure

- `app/`: Nuxt client (`srcDir`).
- `server/`: Nitro server; `server/api/` and `server/middleware/` are the only modules allowed to import h3 or Nitro.
- `shared/`: isomorphic code, run in the browser and in Node.
- `server/db/`: Drizzle schema, SQL migrations (`migrations/`), insert function shared by the aggregator and the seeder; `server/migrate.ts` applies the migrations.
- `server/aggregator/`: aggregator process (`main.ts`), fetch policy, normalization, collection, purge; `server/sources/`: endpoints and adapters of the sources (`registry.ts`), collection filters (`filters.ts`). `tests/fixtures/sources/`: real responses recorded per source.
- `server/feed/`: queries and pages of `POST /api/feed` (feed algorithm, keyset cursor, excluded keyword patterns, popularity levels); `server/search/`: query and pages of `GET /api/search`; `server/db/sql.ts`: SQL fragments shared by both.
- `server/http/`: API error format, rate limiting, response headers, without h3; `server/middleware/rate-limit.ts` applies the rate limiting; `server/renderer/csp.ts` adds the hashes of the inline scripts of the shell to its CSP when it is rendered, the `prerender:generate` hook of `nuxt.config.ts` to the route rules of the prerendered shell.
- `app/navigation/`: routes and destinations of the tab bar, the sidebar and the More sheet (`app/components/navigation/`); `app/plugins/locale.ts`: interface language on launch, `app/composables/useLocaleChoice.ts`: the one chosen in Preferences; `app/components/ui/`: buttons, notice, page header, confirmation dialog, switch and segmented choice of DESIGN.md.
- `app/storage/`: IndexedDB database `veyro` (session, reserve, seen articles, history, favorites) and the localStorage preferences; `app/composables/usePreferences.ts` shares the preferences; `app/validation/storage.ts` validates every read.
- `app/feed/`: feed engine (session, reserve, seen timer, load states) and client of `POST /api/feed`, whose responses `app/validation/api.ts` validates; `app/composables/useFeed.ts` holds the feed of the document; `app/components/feed/`: pager and covers of the feed screen (`app/pages/index.vue`).
- `app/article/`: article date and sharing, layout classes of the list pages, shared by every screen that shows an article; `app/composables/useFavorites.ts`: favorite toggle; `app/composables/useShareNotice.ts`: share notices; `app/components/article/`: list row, list of local copies, overflow menu, cartouche and share notices.
- `app/favorites/`: export and import of the favorites, whose file `app/validation/favorites.ts` validates; History and Favorites screens: `app/pages/history.vue`, `app/pages/favorites.vue`.
- `app/search/`: search engine and client of `GET /api/search`; `app/composables/useSearch.ts` keeps the search of the document in memory; `app/components/search/`: field and filters sheet of the Search screen (`app/pages/search.vue`).
- `app/preferences/`: excluded keywords, switches and layout classes of the Sources and Preferences screens (`app/pages/sources.vue`, `app/pages/settings.vue`), installation offer; `app/composables/useInstall.ts` keeps the installation prompt that `app/plugins/install.ts` catches on launch, and the iOS banner of the Feed. `app/about/legal.ts`: legal notice of the About screen (`app/pages/about.vue`).
- `tests/`: Vitest projects `unit/` (Node), `integration/` (Node, real PostgreSQL) and `app/` (happy-dom); Playwright tests in `e2e/` (`*.spec.ts`).
- Each source root has its own `types/` and `validation/`.
- `docs/`: specifications, architecture, development, deployment

## Commands

Development environment (first run: `cp .env.example .env`):

```bash
docker compose --profile dev up --build --watch
docker compose --profile dev exec app-dev npm test
docker compose --profile dev exec app-dev npm run db:seed
docker compose --profile dev exec aggregator-dev npm run aggregate
```

On the host, after `npm ci` (`npm test` also runs the integration tests, which need `DATABASE_URL`):

```bash
npm run lint
npm run typecheck
npm run db:generate
npx vitest run --project unit --project app
npx vitest run tests/unit/server/validation/env.test.ts
npx playwright install chromium webkit
npm run build && npm run test:e2e
```

## Workflows

- A pull request updates, in the same change, every document it makes stale.
- Branches start from `develop`, are named `<type>/<description>` and are merged into `develop` through a pull request. A production release is a pull request from `develop` to `main`.
- CI (`.github/workflows/checks.flow.yml`, on pull requests to `develop` and `main` and on pushes to `develop`): `npm audit --audit-level=critical`, then `npm run lint` and `npm run typecheck`, then `npm test` against a `postgres:18-alpine` service, the `e2e` job (production build, migrations, seeder, `npm run test:e2e`) and the `image` job (build of `Dockerfile.prod`). `actionlint.flow.yml` lints the workflows when `.github/workflows/` changes.
- Every push to `main` deploys to production (`release.flow.yml`: the same checks, then `publish.inc.yml` and `deploy.inc.yml`), and so does the 1st of every month.

## Conventions

- Nuxt auto-imports are disabled (`imports.autoImport: false`, `components.dirs: []`, `nitro.imports: false`): import every value and component explicitly.
- Every `type` and `interface` lives in the `types/` folder of its root and is imported with a top-level `import type`.
- Raw input (environment variables, `JSON.parse`, storage, API bodies, raw SQL rows) is read only in a `validation/` folder, with Zod; the inferred types are declared in `types/`. Environment variables go through `server/validation/env.ts`.
- No `any`, no `as` outside `validation/`, no `!`, no `enum`, no `@ts-` directive. ESLint enforces these rules (`eslint.config.js`).
- `describe` and `it` titles cite the requirement identifiers of `docs/specifications.md`, such as `(FEED-04)`.

## Anti-patterns

- No `v-html`: source content would be rendered as HTML (XSS). `vue/no-v-html` is an error.
- No third-party resource (font, script, icon, CDN): the CSP only allows `'self'` (NFR-03).
- No fallback in Docker files (`${VAR:-default}`): every variable is read as `${VAR}` and added to `.env.example` in the same change.
- Do not set `lib` or `types` through `typescript.tsConfig` or `nitro.typescript.tsConfig`: Nuxt and Nitro concatenate arrays with their defaults. The compiler options are applied by the `prepare:types` and `types:extend` hooks of `nuxt.config.ts`.
- Never edit `.nuxt/`: it is generated.

## Testing

- Vitest, configured in `vitest.config.ts`: project `unit` runs `tests/unit/**/*.test.ts` in Node, project `integration` runs `tests/integration/**/*.test.ts` in Node against PostgreSQL, project `app` runs `tests/app/**/*.test.ts` in happy-dom.
- The `integration` project creates and migrates `<database>_test` on the server of `DATABASE_URL` (`tests/integration/support/`) and empties it before each test; its files run one at a time. It never touches the development database.
- Tests are type-checked through the Nuxt tsconfigs: `tests/app/` with the client, `tests/unit/` and `tests/integration/` with the server, `tests/e2e/` and `playwright.config.ts` with the configuration files (see `nuxt.config.ts`).
- Playwright, configured in `playwright.config.ts`: projects `android`, `ios` (WebKit) and `desktop`; it starts the production build (`.output/`, run `npm run build` first) on port 3100 with `NODE_ENV=production`, and takes `DATABASE_URL` and `PUBLIC_URL` from the environment. The `app` project has no component test library: components are covered by Playwright, pure modules by Vitest.

## Environment

- Variables: `.env.example`, copied to `.env` (never committed). Compose interpolates the whole file whatever the profile, so every variable it references must be set.
- `app-dev` needs the `db` service; its port is not published on the host.

## Gotchas

- ESLint and the tsconfigs come from `.nuxt/`, generated by `nuxt prepare` (`postinstall`). After changing `nuxt.config.ts`, run `npx nuxt prepare` before `npm run lint`.
- A new root TypeScript configuration file must be added to `CONFIG_FILES` in `nuxt.config.ts` to be type-checked.
- The `develop.watch` entries of `docker-compose.yml` list the synced folders and files: a new top-level folder or configuration file needs its own entry.
- PostgreSQL 18 images store data under `/var/lib/postgresql/18/docker`: the `db-data` volume is mounted on `/var/lib/postgresql`, not on `/var/lib/postgresql/data`.
- `docker compose --profile dev down -v` deletes the dev database volume; production is never handled from this repository.
- The `prod` profile shares the project name, hence the `db` container and its volume, and the `PORT` of the `dev` one: to run the production image locally, give it its own project and variables (`docker compose -p veyro-prodtest --env-file <file> --profile prod up --build --wait`).
- `npm run build` also bundles the aggregator and the migration script into `dist/` (`build:node`, esbuild): the production image has no `node_modules`, so these two entry points must not read files of a package at run time.
- Run `npm run db:generate` on the host: `develop.watch` syncs one way, so a migration generated inside `app-dev` never reaches the repository. drizzle-kit does not manage extensions: `CREATE EXTENSION unaccent` was added by hand to the first migration.
- Migrations run when `app-dev` starts (`Dockerfile.dev`): a new migration is applied by restarting `app-dev`.
- `npm run aggregate` polls only the sources whose `next_allowed_at` (`source_states`) has passed: within an hour of the last collection it polls nothing.
- Adapter tests read the recorded responses of `tests/fixtures/sources/`; fetch tests use a local HTTP stub. No test reaches the real sources.
- Drizzle puts the parameters of a failed query in its error message, and those of a feed query hold the preferences: log API errors through `runApiHandler` (`server/http/api.ts`), which drops them (P-02).
- Security and cache headers are Nitro route rules (`server/http/headers.ts`, `routeRules` of `nuxt.config.ts`), not a middleware: Nitro serves `public/` and `/_nuxt/` before any middleware runs. `nuxt.config.ts` imports `server/http/headers.ts`, which must import nothing: the Node tsconfig of the configuration files only resolves relative imports written with their extension.
- The client IP address of the rate limiting is the last `X-Forwarded-For` entry (`clientAddress`, `server/http/rate-limit.ts`); `getRequestIP(event, { xForwardedFor: true })` of h3 returns the first one, written by the client.
- A new route file in `server/api/` (`<name>.<method>.ts`) must be added to `API_ROUTES` in `server/http/routes.ts`, which gives the `Allow` header of a 405: a unit test compares them.
- A `.vue` file imported by a `.ts` module is error-typed for ESLint (`no-unsafe-assignment`): a component referenced from TypeScript, such as the Feed icon (`app/navigation/icons.ts`), is written as a functional component with `h()`.
- Keep the browser detection of @nuxtjs/i18n off (`detectBrowserLanguage: false`): it picks French for any French entry of `navigator.languages`, whereas PREF-08 reads only the first one (`app/plugins/locale.ts`).
- `localStorage` and `JSON.parse` are banned outside `validation/` by ESLint: get the storage from `browserLocalStorage()` (`app/validation/storage.ts`), which returns null when the browser refuses it. Reads typed by the `idb` schema are still validated: the data outlives the code that wrote it.
- A new IndexedDB store or index raises `DATABASE_VERSION` and adds its step to `upgrade` (`app/storage/database.ts`); never change a step that has shipped. Storage tests open a fresh fake-indexeddb database through `tests/app/storage/support.ts`.
- Feed engine tests go through `createFeedHarness` (`tests/app/feed/support.ts`): fake API, and a manual clock injected into the engine (`scheduler.advance`) rather than `vi.useFakeTimers()`, which would also fake the timers fake-indexeddb schedules its work on.
- Test types that import client code go in `tests/types/app/`, checked with the client tsconfig; `tests/types/*.ts` is checked with the server one, which has no DOM.
- `nuxt.config.ts` imports `server/http/script-hashes.ts` for the prerendered shell: like `server/http/headers.ts`, it must import nothing relative.
- The `ios` Playwright project starts with the iOS installation banner closed (`storageState` of `playwright.config.ts`), so that it never takes room from the covers; `tests/e2e/settings.spec.ts` clears the storage to test it.
- Playwright drives service workers in Chromium only: the offline tests (`tests/e2e/offline.spec.ts`) skip WebKit. The service worker is precached from the production build: check it with `npm run build`, never `nuxt dev`.
- A new page goes in `app/pages/` and in `ROUTES` (`app/navigation/routes.ts`), and in `tests/e2e/navigation.spec.ts`, which reaches every page from every other.
- E2E tests that load the feed mock `POST /api/feed` with `mockFeed` (`tests/e2e/support/feed.ts`): every cold start of `/` calls it, and the tests, run in parallel from one address, would reach its rate limit of 60 requests a minute. Search scenarios mock `GET /api/search` the same way with `mockSearch` (`tests/e2e/support/search.ts`).
- In the feed E2E tests, wait for `expectCurrent` before the next gesture: a cover is current once the feed has settled on it (its neighbors are `inert`), and a scroll started during the snap of the previous one stops on the same cover (`scroll-snap-stop: always`).

## References

- `docs/specifications.md`: before implementing or testing a behavior, for its requirement identifier.
- `docs/architecture.md`: before adding a module, an endpoint, a table or a dependency.
- `docs/development.md`: before changing the dev environment, the scripts, the TypeScript or test setup.
- `docs/deployment.md`: before touching CI, the images or production.
- `PRODUCT.md` and `DESIGN.md`: before any UI work.
- `.claude/skills/add-source/SKILL.md`: before adding a source to the catalog, the complete checklist (vetting, owner choices, code, tests and documents that pin the catalog, real collection).
