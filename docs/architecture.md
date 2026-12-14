# Veyro — Architecture

Design document: what the system is, and why. The requirements cited here (`FEED-04`...) refer to the [specifications](specifications.md). Local development is described in [development.md](development.md), production in [deployment.md](deployment.md).

## Overview

```mermaid
flowchart LR
  subgraph Browser[Browser]
    SPA[Nuxt SPA]
    SW[Service worker]
    Store[(IndexedDB + localStorage)]
    SPA --- SW
    SPA --- Store
  end
  subgraph VPS
    Apache[Apache: TLS, reverse proxy]
    subgraph Compose[docker compose, prod profile]
      App[app-prod: Nitro, SPA + /api]
      Agg[aggregator-prod: collection and purge]
      DB[(db: PostgreSQL 18)]
    end
  end
  Sources[(RSS / Atom / API sources)]
  SPA -- HTTPS --> Apache
  Apache -- "127.0.0.1:PORT" --> App
  App --> DB
  Agg --> DB
  Agg -- HTTPS --> Sources
```

| Component      | Role                                                                                                                                                                  |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Nuxt SPA       | User interface (feed, search, history, favorites, sources, preferences, about). Holds all user data.                                                                  |
| Service worker | Precaches the shell and assets for offline use. Never caches `/api` responses.                                                                                        |
| `app` (Nitro)  | Serves the SPA and the JSON API (`/api/feed`, `/api/search`, `/api/health`). Applies migrations on startup. Stateless apart from the in-memory rate limiting counter. |
| `aggregator`   | Separate Node process, same image as `app`: hourly collection of sources, nightly purge.                                                                              |
| `db`           | PostgreSQL. Disposable: articles and collection state only (P-03).                                                                                                    |
| Apache         | On the host, outside Docker. Terminates TLS and proxies all traffic to `app`.                                                                                         |

## Stack

| Item            | Choice                                                          | Note                                                                           |
| --------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Runtime         | Node 26 (active LTS), `node:26-alpine` image                    | `engines.node`: `>=22` (typescript-strict skill).                              |
| Framework       | Nuxt 4, `ssr: false`, Nitro `node-server` preset                | API as Nitro server routes in the same service.                                |
| Language        | TypeScript `~6.0`                                               | TypeScript 7 is ruled out until typescript-eslint supports it (peer `<6.1.0`). |
| Validation      | Zod 4                                                           | All raw input (see [development.md](development.md#raw-input)).                |
| Database        | PostgreSQL 18, `postgres:18-alpine` image, `unaccent` extension | 19.0 was released on 2026-11-19, too recent.                                   |
| Database access | Drizzle ORM, drizzle-kit, postgres.js driver                    | TypeScript schema, versioned SQL migrations.                                   |
| PWA             | @vite-pwa/nuxt (Workbox, `generateSW`)                          | Icons built from `app/assets/logo.svg` by @vite-pwa/assets-generator.          |
| i18n            | @nuxtjs/i18n                                                    | FR, EN.                                                                        |
| Styling         | Tailwind CSS 4 via `@tailwindcss/vite`, native CSS as needed    | `@nuxtjs/tailwindcss` is ruled out: it supports Tailwind 3 only.               |
| Font            | Archivo, files of `@fontsource-variable/archivo`                | Dev dependency: bundled at build time, served by Veyro (NFR-03).               |
| Icons           | Lucide via `@lucide/vue`                                        | `lucide-vue-next` is deprecated. Imported one by one, bundled at build time.   |
| Client storage  | IndexedDB via `idb`, localStorage                               |                                                                                |
| Scheduling      | croner                                                          | Inside the aggregator process.                                                 |
| XML             | fast-xml-parser                                                 | RSS 2.0 and Atom 1.0, then validated by Zod.                                   |
| Node bundles    | esbuild                                                         | `dist/aggregator.mjs`, `dist/migrate.mjs`.                                     |
| Tests           | Vitest, Playwright, axe-core (`@axe-core/playwright`)           | WCAG 2.2 AA scan of every page in the E2E tests.                               |
| Fake data       | @faker-js/faker                                                 | Dev dependency only.                                                           |
| Lint            | ESLint, typescript-eslint, @nuxt/eslint                         |                                                                                |

## Repository layout

```
.
├── app/                   # Nuxt client (srcDir)
│   ├── pages/  components/  composables/  layouts/
│   ├── assets/css/        # Tailwind entry point, DESIGN.md tokens, native CSS
│   ├── assets/logo.svg    # brand mark, source of the PWA icons
│   ├── feed/  search/     # feed and search engines, clients of POST /api/feed and GET /api/search
│   ├── article/           # article date and sharing, shared by every screen that shows an article
│   ├── favorites/         # export and import of the favorites
│   ├── navigation/        # routes and destinations of the tab bar, the sidebar and the More sheet; icons
│   ├── locale/  plugins/  # interface language on launch (PREF-08)
│   ├── storage/           # IndexedDB and localStorage access
│   ├── types/
│   └── validation/        # browser storage reads, import file
├── server/
│   ├── api/               # Nitro handlers: feed.post.ts, search.get.ts, health.get.ts, 404 and 405 ([...].ts, index.ts)
│   ├── middleware/        # rate limiting
│   ├── renderer/          # renderer plugin: hashes of the inline scripts of the shell in its CSP
│   ├── db/                # schema.ts, client.ts, migrations/, seed.ts
│   ├── http/              # API error format, rate limiting, response headers, without h3
│   ├── feed/  search/     # query business logic
│   ├── aggregator/        # main.ts, scheduler, fetch, adapters, purge
│   ├── sources/           # collection registry (endpoints, intervals, filters)
│   ├── migrate.ts
│   ├── types/
│   └── validation/        # environment variables, source payloads
├── shared/                # isomorphic code, client and server
│   ├── catalog/           # source and theme catalog, visibility computation
│   ├── text/              # text normalization, keyword matching
│   ├── types/
│   └── validation/        # API contract schemas
├── i18n/                  # i18n.config.ts, locales/fr.json, locales/en.json
├── public/                # robots.txt
├── tests/                 # unit/, integration/, app/, e2e/, fixtures/, types/
├── docs/
├── Dockerfile.dev  Dockerfile.prod  .dockerignore
├── docker-compose.yml  .env.example
├── apache.conf
└── nuxt.config.ts  drizzle.config.ts  eslint.config.js  vitest.config.ts  playwright.config.ts  package.json
```

- Modules under `server/` other than `server/api/` and `server/middleware/` import nothing from Nitro or h3: the aggregator, the migration script and the seeder reuse them outside the Nitro server.
- `shared/` contains only code that runs both in the browser and in Node.

## Data model

Database `veyro`, user `veyro`. The source catalog lives in code: there is no `sources` table.

### `articles` table

| Column           | Type          | Constraints                                 | Role                                                                            |
| ---------------- | ------------- | ------------------------------------------- | ------------------------------------------------------------------------------- |
| `id`             | `text`        | primary key                                 | Stable identifier derived from the normalized URL (see below).                  |
| `url`            | `text`        | not null                                    | URL of the original, `http`/`https` only, tracking parameters removed.          |
| `discussion_url` | `text`        | nullable                                    | Discussion page (SRC-05).                                                       |
| `source_id`      | `text`        | not null                                    | Catalog identifier, checked on insert.                                          |
| `language`       | `text`        | not null, `CHECK (language IN ('fr','en'))` | Language of the source at collection time; selects the full-text configuration. |
| `title`          | `text`        | not null, at most 300 characters            | Plain text.                                                                     |
| `excerpt`        | `text`        | nullable, at most 500 characters            | Plain text.                                                                     |
| `published_at`   | `timestamptz` | not null                                    | ART-02.                                                                         |
| `popularity`     | `integer`     | nullable, `CHECK (popularity >= 0)`         | Votes or comments counted by the source, refreshed by its collections (ART-09). |
| `collected_at`   | `timestamptz` | not null, default `now()`                   | Bounds sessions (FEED-03).                                                      |
| `match_text`     | `text`        | not null                                    | Normalized title and excerpt, for excluded keyword matching.                    |
| `search_vector`  | `tsvector`    | not null                                    | Full-text index, computed on insert.                                            |

Indexes: `(published_at DESC, id)`, `(source_id, published_at DESC)`, `GIN (search_vector)`, `(source_id, popularity) WHERE popularity IS NOT NULL` (see Popularity).

### `source_states` table

| Column                 | Type                   | Role                                                  |
| ---------------------- | ---------------------- | ----------------------------------------------------- |
| `source_id`            | `text`, primary key    |                                                       |
| `last_attempt_at`      | `timestamptz` nullable |                                                       |
| `last_success_at`      | `timestamptz` nullable |                                                       |
| `next_allowed_at`      | `timestamptz` nullable | The source is not polled before this time.            |
| `etag`                 | `text` nullable        | `If-None-Match` conditional request.                  |
| `last_modified`        | `text` nullable        | `If-Modified-Since` conditional request.              |
| `consecutive_failures` | `integer`, default 0   | Backoff after failure.                                |
| `last_error`           | `text` nullable        | Diagnostics, visible in the logs and in the database. |

Losing this table (a wipe) only results in an immediate, unconditional collection of every source.

### Article identity

The identifier is computed as follows (`shared/text/url.ts`, tested against real-world cases):

1. Parse the URL; reject any scheme other than `http` and `https`.
2. Remove the fragment and the `utm_*`, `fbclid`, `gclid`, `mc_cid`, `mc_eid`, `ref`, `ref_src` parameters, whatever the case of their name. Sort the remaining parameters by name, keeping their encoding and the relative order of parameters that share a name. This cleaned URL is the `url` column.
3. Deduplication key: lowercase host without the `www.` prefix, port removed if it is the default one, path without a trailing slash (except for the root), sorted parameters. The scheme is not part of it.
4. `id`: SHA-256 of the key, first 16 bytes encoded as base64url (22 characters).

Inserts use `INSERT ... ON CONFLICT (id) DO NOTHING`: the first source collected wins and the duplicate is ignored entirely (ART-03). Then, for each article of the batch that already existed, an `UPDATE` sets the new count when the article belongs to the same source and its count differs (ART-09); an item without count leaves the stored one. The identifier depends only on the URL, so it survives a database wipe (ART-04).

## API contract

Same origin as the SPA, no CORS. JSON responses, `Cache-Control: no-store`. All input is validated by the schemas in `shared/validation/api.ts`. Text lengths are counted in characters, that is Unicode code points, as PostgreSQL's `char_length` counts them. Errors:

```json
{ "error": { "code": "invalid_request", "message": "..." } }
```

| Status | `code`               | When                                                                                   |
| ------ | -------------------- | -------------------------------------------------------------------------------------- |
| 400    | `invalid_request`    | Invalid body or parameters.                                                            |
| 400    | `invalid_cursor`     | Unreadable cursor; the client starts a new session.                                    |
| 404    | `not_found`          | No API route matches the path.                                                         |
| 405    | `method_not_allowed` | The route does not serve this method, `HEAD` and `OPTIONS` included; `Allow` lists the methods it serves. |
| 413    | `payload_too_large`  | Body larger than 128 KiB.                                                              |
| 429    | `rate_limited`       | Rate limit reached, with a `Retry-After` header in seconds.                            |
| 500    | `internal_error`     |                                                                                        |
| 503    | `unavailable`        | Database unreachable.                                                                  |

`404` and `405` are answered by `server/api/[...].ts` and `server/api/index.ts`, from the methods of each route listed in `server/http/routes.ts`; without them, the router of Nitro would fall back to the application shell with a `200`. Outside `/api`, errors are left to Nuxt and its error page.

Article object returned by the API (`ArticleDto`):

```json
{
  "id": "q3Xk2v8mHn1pW0aZbC4dEf",
  "url": "https://example.org/post",
  "discussionUrl": "https://news.ycombinator.com/item?id=1",
  "sourceId": "hacker-news",
  "title": "...",
  "excerpt": "... or null",
  "publishedAt": "2026-12-09T08:00:00.000Z"
}
```

Article object of the feed (`FeedArticleDto`): an `ArticleDto` with `"popularity"`, its level from 1 to 3, or `null` when it has none (ART-09, FEED-17). Search returns plain `ArticleDto` objects.

### `POST /api/feed`

POST rather than GET: the body carries the list of seen articles, too long for a URL, and the response is never cacheable.

```json
{
  "session": {
    "seed": "base64url, 16 bytes",
    "asOf": "2026-12-09T10:00:00.000Z or null"
  },
  "cursor": "opaque or null",
  "preferences": {
    "disabledSources": ["the-verge"],
    "disabledLanguages": ["en"],
    "disabledThemes": ["news"],
    "excludedKeywords": ["crypto"]
  },
  "exclude": ["<article id>"]
}
```

| Field           | Rule                                                                                                                                                                                                                                                     |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `session.seed`  | Generated by the client when the session starts (FEED-01), 16 random bytes.                                                                                                                                                                              |
| `session.asOf`  | `null` on the first request of the session: the server sets the reference time to `now()` and returns it; the client then sends it back unchanged.                                                                                                       |
| `cursor`        | `null` for the first page.                                                                                                                                                                                                                               |
| `preferences.*` | Lists of disabled items (PREF-02 to PREF-05). Identifiers unknown to the server are ignored: the client may run a different catalog version during a deployment. At most 100 entries per list; keywords are limited to 50 entries of 1 to 50 characters. |
| `exclude`       | Identifiers of seen articles whose publication date falls within the recent window, at most 3,000 (the most recent ones).                                                                                                                                |

Response: `{ "asOf": "...", "articles": [FeedArticleDto], "nextCursor": "opaque or null" }`. A page holds 50 articles; a partial page with `nextCursor` set to `null` means both phases are exhausted (FEED-12).

### `GET /api/search`

| Parameter  | Rule                                   |
| ---------- | -------------------------------------- |
| `q`        | 2 to 200 characters, SEARCH-02 syntax. |
| `sources`  | Optional, comma-separated identifiers. |
| `language` | Optional, `fr` or `en`.                |
| `themes`   | Optional, comma-separated identifiers. |
| `page`     | 1 to 25, default 1.                    |

Response: `{ "articles": [ArticleDto], "page": 1, "hasMore": true }`, 20 articles per page; `hasMore` is `false` on page 25 (SEARCH-06). No preferences are sent (SEARCH-05): any other parameter is ignored, and a repeated parameter is an `invalid_request`.

### `GET /api/health`

`200 { "status": "ok" }` if the database responds, `503` otherwise. Used by the Docker healthcheck, exempt from rate limiting.

### Rate limiting

Nitro middleware, fixed one-minute window per IP address, in-memory counters (single `app` instance): 60 requests for `/api/feed`, 30 for `/api/search` (NFR-01). The IP address is the last entry of `X-Forwarded-For`, the one Apache appends; earlier entries are supplied by the client and ignored. This is only safe because the `app` port listens on `127.0.0.1` only (see [deployment.md](deployment.md)). Without `X-Forwarded-For` (development, tests), the address of the socket is used. Every request whose path the router serves as the route counts, whatever its method: trailing slash, query string and percent-encoded forms included. Starting a session uses 4 requests (200 articles in pages of 50).

## Feed algorithm

### Eligible set

For a given request, an article is eligible if:

- `collected_at <= asOf` (FEED-03);
- `source_id` belongs to the visible sources, computed by `shared/catalog/visibility.ts` from the catalog and the preferences (PREF-06); a source removed from the catalog is never visible (SRC-06);
- no excluded keyword matches `match_text`;
- `id` is not in `exclude`.

### Phase 1: recent window, weighted shuffle

Eligible articles with `published_at > asOf - 72 h`, sorted by a weighted sampling key (Efraimidis–Spirakis method):

- `u`: uniform value in the open interval (0, 1), `(n + 0.5) / 2^52` with `n` the first 52 bits of `md5(seed || id)`, deterministic within a session;
- `age_h`: `(asOf - published_at)` in hours, clamped to a minimum of 0;
- weight `w = 2^(-age_h / 24)`, i.e. a 24-hour half-life (FEED-04);
- key `ln(u) / w`, sorted descending, ties broken by ascending `id`.

The key depends only on `seed`, `asOf` and the article: the order is stable across the pages of a session and does not depend on preferences, so they can change mid-session without invalidating the cursor (FEED-15). The window holds on the order of a thousand articles: the key is computed on every request, without a dedicated index.

### Phase 2: reverse chronological

Eligible articles with `published_at <= asOf - 72 h`, sorted by `published_at DESC, id DESC`. A page that exhausts phase 1 is filled up with phase 2 articles in the same response.

### Cursor

Keyset pagination, never offset: an article collected or purged between two pages causes neither duplicates nor gaps. The cursor is base64url-encoded JSON, validated by Zod on receipt:

- phase 1: `{ "v": 1, "phase": 1, "key": <number>, "id": "<id>" }`;
- phase 2: `{ "v": 1, "phase": 2, "publishedAt": "<ISO, to the microsecond>", "id": "<id>" }`.

### Excluding seen articles

- Phase 1: server-side exclusion, through `exclude`. The list is bounded by the window, so the reserve fills with unseen articles within 4 requests.
- Phase 2: client-side filtering. Seen articles are sparse there; a page that is entirely filtered out triggers the next one.
- The client also filters the reserve whenever an article is seen elsewhere (search, history, favorites).

### Excluded keywords

`shared/text/normalize.ts` produces the comparison form: NFD decomposition, diacritics stripped, lowercase, whitespace collapsed. It is used for `match_text` (computed on insert), for keywords on the server side and for filtering the reserve on the client side. `match_text` holds the normalized title and the normalized excerpt joined by a line break, so that a phrase never spans both. A keyword matches if it is bounded on each side by the start or end of the text, or by a character that is neither a letter nor a digit (PREF-05). In SQL: `match_text ~ ('(^|[^[:alnum:]])' || <escaped keyword> || '($|[^[:alnum:]])')`, every character of the keyword other than a letter, a digit or a space escaped with a backslash. Letters and digits are those of the `[[:alnum:]]` class of the `postgres:18-alpine` image: letters, decimal digits of any script and letter numbers, written `[\p{L}\p{Nd}\p{Nl}]` in `shared/text/keywords.ts`; superscripts, fractions and circled digits are not. A test checks that the SQL and TypeScript implementations give the same results on a shared set of cases.

### Popularity

`server/feed/popularity.ts` gives each article of a page its level (ART-09). Both phase queries start with the CTE `popularity_ranks`: for each source and each value of `popularity`, the number of its articles with a lower value (`below`), with that value (`equal`) and with a value at all (`total`), from one index-only scan of `(source_id, popularity) WHERE popularity IS NOT NULL` grouped by source and value, with two window sums. Each article is joined to the row of its own source and value and returns the three counts as one JSON column, `null` without popularity. The level is computed in TypeScript (`popularityLevel`): none below 10 articles with a value in the source, otherwise the percentile rank `(below + equal / 2) / total`, level 3 from 0.8, level 2 from 0.5, level 1 below.

The distribution covers every article of the source in the database, whatever the preferences, the reference time and the articles seen: the level of an article depends neither on the reader nor on the session, and a new collection or the purge can move it from one page to the next. The scan reads a few thousand index entries per page, whatever the size of the page.

## Search

- `search_vector` is computed on insert: `setweight(to_tsvector(cfg, unaccent(title)), 'A') || setweight(to_tsvector(cfg, unaccent(coalesce(excerpt, ''))), 'B')`, with `cfg` set to `french` or `english` according to `language`. It is a regular column rather than a generated one, because `unaccent` is not `IMMUTABLE`. Changing this formula requires a migration that recomputes the column.
- Query (`server/search/query.ts`): the language of the query is unknown, so it is parsed with both configurations, `websearch_to_tsquery('french', unaccent(q))` and `websearch_to_tsquery('english', unaccent(q))`, and each article is matched against the parse of its own language, the one its `search_vector` was built with (SEARCH-01). Matching an article against either parse would let an excluded word through: `cloud -security` parses to `!'secur'` in English and `!'security'` in French, so an English article about security would match through the French parse (SEARCH-02). Consequence: a stop word of one language typed in the query is required in the articles of the other language (`le cloud` finds no English article), as SEARCH-02 requires every word.
- Sort: `ts_rank_cd(search_vector, <parse of the article's language>) DESC, published_at DESC, id DESC`. Offset pagination, capped at 25 pages: relevance ordering does not lend itself to keyset pagination, and the depth is limited.
- Filters: `source_id` among the catalog sources left by the `sources` and `themes` filters, themes being translated into a list of sources through the catalog, and `language = ...`. An empty list is no filter; unknown identifiers are ignored, so a filter made only of unknown identifiers finds nothing. Only catalog sources are queried (SRC-06).
- A query made only of stop words parses to an empty query, which finds nothing and raises a PostgreSQL notice. postgres.js prints every notice with `console.log`, outside the JSON log lines: the connections of `server/db/client.ts` set `client_min_messages` to `warning`.

## Aggregator

### Runtime

- Process: `node dist/aggregator.mjs` in production, `tsx watch server/aggregator/main.ts` in development. The `--once` option runs a single collection and exits.
- Scheduling with croner, protected against overlapping runs: collection at `0 * * * *` (UTC) and on startup (AGG-01); purge at `0 3 * * *` (Europe/Paris): `DELETE FROM articles WHERE published_at < now() - interval '90 days'` (AGG-03).
- Only one instance runs. Scaling the service to several replicas would duplicate collections.

### Collecting a source

1. A source is due if `next_allowed_at` is null or in the past.
2. At most four sources in parallel, never two concurrent requests to the same host.
3. HTTPS requests only, at most 5 redirects (HTTPS only), 15 s timeout, body of at most 5 MiB. Headers: `User-Agent: VeyroBot/1.0 (+<PUBLIC_URL>)`, `If-None-Match` and `If-Modified-Since` from `source_states`.
4. Response:

| Response                           | Effect                                                                                                    |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------- |
| 200                                | Parse, insert, `consecutive_failures = 0`, `next_allowed_at = now + minimum interval`.                    |
| 304                                | Nothing new; same update as a success.                                                                    |
| 429 or 503 with `Retry-After`      | `next_allowed_at = now + Retry-After`, capped at 24 h; `consecutive_failures` unchanged.                  |
| Other error, timeout, invalid body | `consecutive_failures + 1`, `next_allowed_at = now + min(interval × 2^failures, 24 h)`, `last_error` set. |

5. Parsing: XML through fast-xml-parser, then RSS 2.0 / Atom 1.0 Zod schemas (`server/validation/feeds.ts`); JSON APIs through their own Zod schemas (`server/validation/apis.ts`). An invalid item is skipped and counted; it does not fail the source.
6. Normalization: tags stripped from title and excerpt, entities decoded, whitespace collapsed; excerpt cut at 500 characters on the last whole word, followed by "…"; date clamped (ART-02); URLs normalized (see Article identity).
7. Insertion in one transaction per source, `ON CONFLICT (id) DO NOTHING`, then the refresh of the counts of the articles the source had already stored (see Article identity).
8. Logging: one JSON line per source, `{ level, msg, sourceId, status, fetched, inserted, skipped, durationMs, error }`, on standard output. `status` is `ok`, `not_modified`, `deferred` (`Retry-After`) or `failed`; `skipped` counts invalid items and duplicates; `error` is null unless the source failed.

### Collection registry

Minimum interval of 60 minutes for all sources: none publishes a stricter limit for hourly use. Hacker News via Algolia documents 10,000 requests per hour per IP.

| Source                  | Endpoint                                                                                                                    | Adapter      | Filter and mappings                                                                                                                                                                 |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------- | ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hacker-news`           | `https://hn.algolia.com/api/v1/search_by_date?tags=story&numericFilters=points>=250,created_at_i>{now-72h}&hitsPerPage=100` | `hn-algolia` | `url`: `hit.url`, falling back to the item page. `discussionUrl`: the item page if `hit.url` exists. Excerpt: `story_text` as plain text. Date: `created_at`. Popularity: `points`. |
| `lobsters`              | `https://lobste.rs/hottest.json`                                                                                            | `lobsters`   | `url`: `url`, falling back to `comments_url`. `discussionUrl`: `comments_url` if `url` exists. Excerpt: `description`. Date: `created_at`. Popularity: `score`.                     |
| `dev-community`         | `https://dev.to/api/articles?top=3&per_page=100`                                                                            | `forem`      | `public_reactions_count >= 50`, filtered by Veyro. Excerpt: `description`. Date: `published_timestamp`. Popularity: `public_reactions_count`.                                       |
| `journal-du-hacker`     | `https://www.journalduhacker.net/rss`                                                                                       | `rss`        | `<link>`: external article; `<comments>`: discussion.                                                                                                                               |
| `ars-technica`          | `https://feeds.arstechnica.com/arstechnica/technology-lab`                                                                  | `rss`        |                                                                                                                                                                                     |
| `the-register`          | `https://www.theregister.com/headlines.atom`                                                                                | `rss`        | Serves RSS 2.0 despite the extension.                                                                                                                                               |
| `techcrunch`            | `https://techcrunch.com/feed/`                                                                                              | `rss`        |                                                                                                                                                                                     |
| `the-verge`             | `https://www.theverge.com/rss/index.xml`                                                                                    | `atom`       | Serves Atom despite the path.                                                                                                                                                       |
| `le-monde-informatique` | `https://www.lemondeinformatique.fr/flux-rss/thematique/toutes-les-actualites/rss.xml`                                      | `rss`        |                                                                                                                                                                                     |
| `zdnet-fr`              | `https://www.zdnet.fr/feeds/rss/actualites/`                                                                                | `rss`        |                                                                                                                                                                                     |
| `linuxfr`               | `https://linuxfr.org/news.atom`                                                                                             | `atom`       |                                                                                                                                                                                     |
| `cert-fr`               | `https://www.cert.ssi.gouv.fr/feed/`                                                                                        | `rss`        |                                                                                                                                                                                     |
| `krebs-on-security`     | `https://krebsonsecurity.com/feed/`                                                                                         | `rss`        |                                                                                                                                                                                     |
| `simon-willison`        | `https://simonwillison.net/atom/everything/`                                                                                | `atom`       |                                                                                                                                                                                     |
| `github-blog`           | `https://github.blog/feed/`                                                                                                 | `rss`        |                                                                                                                                                                                     |
| `infoq`                 | `https://feed.infoq.com/`                                                                                                   | `rss`        |                                                                                                                                                                                     |
| `korben`                | `https://korben.info/feed`                                                                                                  | `rss`        |                                                                                                                                                                                     |
| `developpez`            | `https://www.developpez.com/index/rss`                                                                                      | `rss`        |                                                                                                                                                                                     |
| `wordpress-news`        | `https://wordpress.org/news/feed/`                                                                                          | `rss`        |                                                                                                                                                                                     |

Generic adapter mappings:

- `rss`: `link`; `title`; excerpt from `description`, falling back to truncated `content:encoded`; date from `pubDate`, falling back to `dc:date`; `comments` as the discussion link; `slash:comments` as the popularity, when it is a whole number of at most nine digits. Among the sources of the catalog, only Ars Technica and Krebs on Security fill it.
- `atom`: `link[rel=alternate]` (falling back to the first `link`); `title`; excerpt from `summary`, falling back to truncated `content`; date from `published`, falling back to `updated`; no popularity.

The popularity is the count of votes of the source, or of comments when it has no votes (ART-09); a count outside the bounds of the `integer` column is stored as no popularity.

Full content is never stored: it is only used to produce an excerpt of at most 500 characters when the source provides no summary.

### Adding a source

1. Add the identifier to the `SourceId` type in `shared/types/catalog.ts`, then an entry to the catalog in `shared/catalog/sources.ts`: identifier, name, root URL, access type, language, themes.
2. Add an entry to the registry in `server/sources/registry.ts`: endpoint (a function of the collection time when it holds a time window), adapter, minimum interval. A collection filter is applied by the adapter in `server/aggregator/adapters.ts`, with its thresholds in `server/sources/filters.ts`. An API adapter maps the count of votes, or of comments, to `popularity`, `null` when the source exposes none (ART-09), and ART-09 lists the source.
3. Record a real response in `tests/fixtures/sources/<id>.xml|json` and test the adapter against that fixture.
4. Update section 4 of the [specifications](specifications.md) and the table above.

A source requiring an API key would receive it through an environment variable of the aggregator; no source in the current catalog requires one.

## Client

### Local storage

| Data                         | Storage                                         | Limit                           | Content                                                                                |
| ---------------------------- | ----------------------------------------------- | ------------------------------- | -------------------------------------------------------------------------------------- |
| Preferences                  | localStorage `veyro:preferences`                |                                 | `{ version: 1, disabledSources, disabledLanguages, disabledThemes, excludedKeywords }` |
| Dismissed iOS install banner | localStorage `veyro:ios-install-hint-dismissed` |                                 | boolean                                                                                |
| UI language                  | localStorage `veyro:locale`                     |                                 | `fr` or `en`; absent while the interface follows the browser (Automatic)               |
| Session                      | IndexedDB, `session` store, key `current`       | 1 record                        | `{ seed, asOf, cursor, exhausted }`                                                    |
| Reserve                      | IndexedDB, `queue` store, index `rank`          | 200 articles                    | `FeedArticleDto` and `rank` in the session                                             |
| Seen articles                | IndexedDB, `seen` store, index `publishedAt`    | published less than 90 days ago | `{ id, publishedAt, seenAt }`                                                          |
| History                      | IndexedDB, `history` store, index `viewedAt`    | 500 entries                     | `ArticleSnapshot` and `viewedAt`                                                       |
| Favorites                    | IndexedDB, `favorites` store, index `addedAt`   |                                 | `ArticleSnapshot` and `addedAt`                                                        |

- `ArticleSnapshot` is an `ArticleDto` plus the source name, so that it stays readable if the source leaves the catalog; a source unknown to the catalog of the client is named by its identifier, except in a copy made from another copy (a favorite added from History), which keeps the name of the first one.
- A reserve record without `popularity`, written before FEED-17, or with an unreadable one, reads as an article without popularity. `ArticleSnapshot` copies the fields of an `ArticleDto` only: History and Favorites keep no popularity (FEED-17).
- IndexedDB database `veyro`, schema version 1, schema changes in the `upgrade` callback of `idb` (`app/storage/database.ts`). Records are flat, keyed by the article `id`. The times written by the client (`publishedAt` and `seenAt` of the seen articles, `viewedAt`, `addedAt`) are milliseconds since the epoch, so that the indexes order and bound them as numbers; the article fields keep the ISO strings of the API, and the export converts `addedAt` back to ISO.
- Every read goes through `app/validation/storage.ts`, the only module that touches `localStorage`. An invalid record is skipped, left in place, and reported with `console.warn`; invalid preferences are replaced by the defaults and reported the same way. When the browser refuses `localStorage`, the preferences last for the visit.
- Seen article: `markArticleSeen` writes `seen`, moves the article to the top of `history` and removes it from `queue` in one transaction, then deletes the oldest history entries beyond 500. `pruneSeen` deletes the seen articles published more than 90 days ago.
- The preferences store what is disabled, so a source, language or theme added to the catalog is active. They are shared by the `usePreferences` composable, kept in step with the other tabs through the `storage` event.
- `navigator.storage.persist()` is called when the first favorite is added (FAV-06).

### Favorites export format

```json
{
  "format": "veyro-favorites",
  "version": 1,
  "exportedAt": "2026-12-09T10:00:00.000Z",
  "favorites": [
    {
      "id": "q3Xk2v8mHn1pW0aZbC4dEf",
      "url": "https://example.org/post",
      "discussionUrl": null,
      "sourceId": "lobsters",
      "sourceName": "Lobsters",
      "title": "...",
      "excerpt": null,
      "publishedAt": "2026-12-08T08:00:00.000Z",
      "addedAt": "2026-12-09T09:00:00.000Z"
    }
  ]
}
```

The file is named `veyro-favorites-YYYY-MM-DD.json` after the local date of the export (FAV-04), and lists the favorites from the most recently added.

Import validates the whole file with Zod (`app/validation/favorites.ts`) before writing anything: a file that is not JSON, of another format or version, or with a single invalid favorite is rejected and nothing is written (FAV-05). The favorites are then merged in one transaction (`mergeFavorites`, `app/storage/favorites.ts`): a favorite already present is kept as it is, `addedAt` included, and an article listed twice in the file is added once. The outcome counts the favorites imported and already present.

### Feed lifecycle

- Cold start = loading the JavaScript document. On startup, if the network responds, a session starts: new `seed`, reserve cleared, first page requested, first article displayed, then the reserve is filled up in pages of 50 in the background. If the first request fails because of the network, the feed falls back to the existing reserve (FEED-02).
- The reserve is the current article and the unseen articles ahead of it: the `queue` store loses an article when it is seen and when the user moves past it without seeing it, so that an offline cold start resumes where the user left. It is refilled as soon as it drops below 100 unseen articles, as long as `nextCursor` is not null, one page at a time while a whole page of 50 fits under the 200 of FEED-11. Pages are filtered on the client against the seen articles, the articles already in the session and the current preferences; a page entirely filtered out leads to the next one.
- Seen article: 2,000 ms timer on the current article, while the feed page is displayed (`activate`/`deactivate`), paused on `visibilitychange` (FEED-08). When it fires: write to `seen` and `history`, remove from the `queue` store. The article stays in the session's in-memory list so the user can go back to it. An article seen on another screen (`markSeen`) leaves the articles ahead.
- Preference change: the reserve is filtered with the functions from `shared/catalog/visibility.ts` and `shared/text/`; subsequent pages are requested with the new preferences and the same cursor.
- Failed requests (`app/feed/api.ts` sorts them, `app/feed/engine.ts` handles them): without network, loading resumes on the `online` event and every 30 seconds (FEED-13); over the rate limit, after the delay of `Retry-After`, a minute when it is missing (NFR-01); after a server error or a response that does not match the contract, on Retry only (FEED-16). `invalid_cursor` starts a new session that keeps the current article on screen; a second one in the same fill is a server error. When the cold start fails for another reason than the network, or no source is visible (FEED-14, no request is sent), the stored reserve is shown and the new session starts on the next successful load.
- Rendering (`app/components/feed/FeedPager.vue`): vertical scroll container with CSS scroll snapping (`scroll-snap-type: y mandatory`, `scroll-snap-stop: always` on every cover) and `overscroll-behavior-y: contain` to prevent pull-to-refresh (FEED-09). Every article of the session, then a state cover (loading, end, offline, error, rate limit, no source), has a slot one screen high; only the current cover and its immediate neighbors are rendered, and the neighbors are `inert`. A swipe is taken into account once the container rests aligned on a cover (`scrollend`, or 120 ms without a scroll event where it is missing), and the feed passes every article up to it. The mouse wheel is intercepted: one gesture, events less than 200 ms apart, advances exactly one article (FEED-10); the arrow keys, Page Up and Page Down and the Previous and Next buttons move the feed, which scrolls the container to the current cover. The browser keeps a container on the element it was snapped to when the layout changes: the key of the state cover changes with the last article, so that the articles that arrive before it do not carry the screen past them.
- Feed state lives in a singleton composable (`app/composables/useFeed.ts`), started on first use; no store library. The engine (`createFeedEngine`) takes its browser dependencies (fetch, IndexedDB, clock, timers, `online` and `visibilitychange` events) as parameters, so that the tests drive it with a fake API and a manual clock.

### Search screen

- State: the query, the filters, the results and their scroll position live in memory in a singleton composable (`app/composables/useSearch.ts`) for the life of the document; nothing goes to the URL or to storage. The engine (`createSearchEngine`, `app/search/engine.ts`) takes fetch, the clock, the timers and the `online` event as parameters, like the feed engine; `app/search/api.ts` builds the request and sorts its outcome.
- Sending (SEARCH-06): the trimmed query, 2 to 200 characters counted as the API counts them (code points), 300 ms after the last keystroke or at once on submit. A search identical to the last one sent (same query, same filters) is not sent again, and the answer of a search replaced before it came back is dropped. The filters apply when their sheet closes, at once when the query can be sent; preferences are never sent (SEARCH-05).
- Pages: the next page is requested when less than 800 px are left to scroll in the results, up to page 25 (500 results, then a note says that more may exist). An article already listed is skipped: one collected between two requests shifts the offsets.
- Failures: without network, nothing is sent and the "connection required" message is shown; the search resumes on the `online` event (SEARCH-08). Over the rate limit, after the delay of `Retry-After`, a minute when it is missing (NFR-01). After a server error or a response that does not match the contract, on Retry only. A failed next page keeps the results listed.
- Opening an article from a row, its original or its discussion (ART-06), goes through `markSeenElsewhere` (`app/composables/useFeed.ts`): the feed engine marks it seen when it runs; otherwise the article is written to `seen` and `history` and removed from `queue` directly, so that Search never starts a feed session.
- The list row, its overflow menu, the cartouche and the share notices (`app/components/article/`, `app/composables/useShareNotice.ts`) are shared with the feed, History and Favorites.

### History and Favorites screens

- Both pages read their store once, when they open (`readHistory`, `readFavorites`), and list every entry at once; they read IndexedDB only, so they work offline (HIST-06, FAV-01). The list does not follow the changes made while it is shown: an article opened from History moves to the top on the next visit (HIST-02), and a favorite removed with its row's button stays listed, its button released, until the page is left, so that a mistake is undone with one tap. The favorite state of the rows comes from `useFavorites`.
- The rows are those of Search without the excerpt (`app/components/article/ArticleList.vue`); opening an article goes through `markSeenElsewhere`, as in Search.
- Clear all asks for confirmation in a modal `<dialog>` (`app/components/ui/ConfirmDialog.vue`). History: `clearHistory` empties the `history` store and leaves `seen` alone, so the articles already seen do not come back in the feed (HIST-04, HIST-07). Favorites: `clearFavorites`, then `useFavorites` reloads its identifiers.
- Export reads every favorite and downloads the file through an object URL (`app/favorites/transfer.ts`). Import reads the chosen file as text and passes it to `importFavoritesFile`; after a merge, `useFavorites` reloads its identifiers and the page reads the list again. The summary is a notice that goes away after 4 seconds; a rejected file, a file without favorites and a storage failure leave a notice that stays until closed.

### Sources, Preferences and About screens

- Sources and Preferences read and write the preferences through `usePreferences` only, and every change applies at once (`applyPreferences`, `app/preferences/update.ts`): the feed filters its reserve as for any preference change. The catalog is bundled in the client (`shared/catalog/`), so the three pages work offline (SRCP-04).
- Sources: switching a source off lists it in `disabledSources` (SRCP-02). A source switched on but hidden by a disabled language or theme (`isSourceVisible`, `shared/catalog/visibility.ts`) carries the "hidden by your preferences" note, a link to Preferences (SRCP-03). Switching every source off is allowed: the feed shows its no-source state (FEED-14), and both pages say that the feed will stay empty.
- Excluded keywords (PREF-05): `addKeyword` (`app/preferences/keywords.ts`) keeps the entry as typed, spaces trimmed and collapsed; it refuses an empty entry, an entry over 50 characters counted in code points as the API counts them, and a 51st entry, and ignores an entry equal to a listed one ignoring case and accents (`normalizeText`), naming the listed one. The limits are those of the validation of `POST /api/feed` (`MAX_KEYWORD_LENGTH`, `MAX_EXCLUDED_KEYWORDS`, `shared/validation/api.ts`).
- Interface language (PREF-08): see [i18n](#i18n).
- Installation (PWA-04): `app/plugins/install.ts` listens from launch for `beforeinstallprompt`, which Chromium fires once the app is installable; `useInstall` (`app/composables/useInstall.ts`) keeps the event, stops the browser's own prompt and hands it to the Install button of Preferences, where it serves once. `appinstalled` and `display-mode: standalone` mark the app installed. Safari on iOS and iPadOS fires no such event: outside the installed app, the Feed shows a banner with the steps at every launch until it is closed (`veyro:ios-install-hint-dismissed`), and Preferences repeats them. iPadOS is recognized by its Mac user agent with touch points (`isIosSafari`, `app/preferences/install.ts`); Chrome, Firefox and Edge on iOS are left out: the steps shown are those of Safari.
- About (ABOUT-01, ABOUT-02): the legal values live in `app/about/legal.ts` and are not translated (I18N-02); the credited sources come from the catalog.

### Service worker

- The SPA shell is prerendered at build time (`nitro.prerender.routes: ['/']`) and precached along with the assets, i18n messages and icons. Navigations fall back to this shell (`navigateFallback`), except `/api/`.
- `/api/` is never cached by the service worker: offline data comes from IndexedDB.
- No `skipWaiting`: the new version waits until all windows are closed and activates on the next launch (PWA-03). The service worker is registered by the client plugin of `@vite-pwa/nuxt` in `prompt` mode, without any prompt: the app never sends the `SKIP_WAITING` message that would activate a waiting version. Outdated precaches are removed once the new version is active.
- Manifest (`manifest.webmanifest`, generated): name and short name Veyro, the English description of the product (`lang: en`, the default interface language), `display: standalone`, `orientation: any`, start URL and scope `/`, theme and background colors the near-black of the logo (`#0B0A10`). The shell carries the manifest link, the `theme-color` meta, the iOS metas (`apple-mobile-web-app-capable`, status bar `black-translucent` over the near-black of the top safe area, title Veyro), the favicon and the Apple touch icon.
- Icons generated at build time from `app/assets/logo.svg` by the PWA module (`pwaAssets`, with sharp): 64, 192 and 512 px edge to edge, a 512 px maskable icon and the 180 px Apple touch icon on near-black with padding (30 % and 20 %), so that the waves stay inside the safe zone. `favicon.ico`, the logo with rounded corners, is generated from the same file by the `veyro:favicon` module of `nuxt.config.ts`: the PWA module cannot round an icon.
- The service worker is not registered by `nuxt dev`.
- Nuxt's public runtime config is not used: the client needs no environment values, and the image stays identical whatever the environment.

### i18n

@nuxtjs/i18n, `no_prefix` strategy, `fr` and `en` locales. Messages live in `i18n/locales/*.json` and are bundled by `i18n/i18n.config.ts` given their small size.

The interface language is set on launch by `app/plugins/locale.ts` (PREF-08): French when `navigator.language` is `fr` or `fr-*`, English otherwise. The browser detection of the module is off (`detectBrowserLanguage: false`): it ranks every entry of `navigator.languages`, and would pick French for a browser set to German then French. The language chosen in Preferences takes precedence over the browser language: `veyro:locale` holds it, read through `readStoredLocale` (`app/validation/storage.ts`), and Automatic removes it. `app/composables/useLocaleChoice.ts` stores the choice and switches the messages at once, without a reload.

### Styling

- Tailwind CSS 4, compiled at build time by `@tailwindcss/vite` into a stylesheet served by Veyro: no third-party resource (NFR-03) and nothing outside `style-src 'self'`.
- Single entry point `app/assets/css/main.css`: `@import "tailwindcss"`, then the [DESIGN.md](../DESIGN.md) tokens in `@theme`: colors, font family, type scale, radii, the overlaid panel shadow, breakpoints `medium` (600 px) and `expanded` (1024 px). Tailwind's default colors, radii, shadows and breakpoints are reset (`--color-*: initial` and the equivalent for each namespace), so that only DESIGN.md values exist as utilities. Spacing keeps Tailwind's 4 px base, which matches the DESIGN.md rhythm.
- Light and dark: the `dark:` variant follows `prefers-color-scheme`, Tailwind's default, with no class toggle.
- Native CSS complements the utilities where they fall short, in the components' `<style scoped>` blocks or in `main.css` (for example the Archivo `@font-face` declarations).
- Archivo: the variable woff2 files of the Latin and Latin Extended subsets, declared in `main.css` from `@fontsource-variable/archivo` and emitted by Vite under `/_nuxt/`.
- Focus ring: a 2 px outline in the ink of the surface, set on `:focus-visible` in `main.css`; the `focus-halo` utility adds the 5 px halo of the primary button, and `surface-cover` switches both to the ink of the cover.
- Tailwind 4 requires Safari 16.4, Chrome 111 and Firefox 128 or later. The platforms of PLAT-01 are above that; on older untested browsers (PLAT-02), the styling is not guaranteed.

## Security

- No HTML from a source is ever rendered: text interpolation only, with the ESLint rule `vue/no-v-html` set to error.
- External links: `http`/`https` only (checked at collection time), `target="_blank"` and `rel="noopener noreferrer"`.
- Headers set on every response by the route rules of Nitro (`server/http/headers.ts`, `routeRules` of `nuxt.config.ts`), applied before any handler, the static assets included:

| Header                    | Value                                                                                                                                                                                                                                     |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Content-Security-Policy` | `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; manifest-src 'self'; worker-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'` |
| `X-Content-Type-Options`  | `nosniff`                                                                                                                                                                                                                                 |
| `Referrer-Policy`         | `strict-origin-when-cross-origin`                                                                                                                                                                                                         |
| `Permissions-Policy`      | `camera=(), microphone=(), geolocation=()`                                                                                                                                                                                                |
| `X-Robots-Tag`            | `noindex, nofollow` (ABOUT-03), with a `robots.txt` that disallows everything                                                                                                                                                             |

- The Nuxt shell holds inline scripts: the runtime configuration (`window.__NUXT__`) and the import map of the entry. When a shell is rendered, the renderer plugin `server/renderer/csp.ts` adds the SHA-256 hash of each of them to the `script-src` of its policy; data blocks (`application/json`) are not hashed. The shell carries no request data. The shell prerendered at build time for the service worker is served as a static file, which the renderer plugin never sees: the `prerender:generate` hook of `nuxt.config.ts` computes the hashes of its inline scripts (`server/http/script-hashes.ts`) and adds its policy to the route rules of `/` and `/index.html`, which Nuxt compiles into the server after prerendering. Playwright tests fail on any CSP violation reported in the console, on the prerendered shell and on the shell served offline by the service worker.
- HSTS is set by Apache.
- Caching: versioned `/_nuxt/*` assets as `public, max-age=31536000, immutable`, from the rule Nitro derives from their public asset directory and removes when the asset does not exist; shell, `sw.js`, manifest and every other path as `no-cache`; `/api` as `no-store`.
 - Request bodies are limited to 128 KiB by the app (`server/http/body.ts`).
- Neither request bodies nor preferences are logged (P-02). Drizzle puts the parameters of a failed query in its error message: `server/http/api.ts` logs only the SQL text, with its placeholders, and the cause.
- PostgreSQL is reachable only from the project's Docker network.

## Configuration

Environment variables are read once at startup by `server/validation/env.ts`; a missing or invalid value stops the process with an explicit message.

| Variable       | Services            | Role                                                                            |
| -------------- | ------------------- | ------------------------------------------------------------------------------- |
| `DATABASE_URL` | `app`, `aggregator` | Built in `docker-compose.yml`: `postgres://veyro:${DB_PASSWORD}@db:5432/veyro`. |
| `PUBLIC_URL`   | `aggregator`        | Value of `NUXT_PUBLIC_URL`, included in the `User-Agent`.                       |
| `NODE_ENV`     | all                 | `development` or `production`, set by the image; `test` when run by Vitest.     |

Nitro listens on port 3000 inside the container; the host port comes from `PORT` (see [deployment.md](deployment.md)).

## Decisions and rationale

- A single image for `app` and `aggregator`, two commands: the business code (database, normalization, catalog) is shared without an intermediate package, and Docker Hub hosts only one repository.
- Migrations are applied by `app` before it starts listening: its healthcheck only passes once the schema is up to date, and `aggregator` waits for that healthcheck. No one-off service is needed, and a wiped volume is repaired by a simple restart.
- Catalog bundled into the client: the Sources page works offline and there is no `/api/sources` endpoint. Client and server compute visibility with the same module.
- Identifier derived from the URL: local user data outlives the disposable database.
- No images, no full content: strict CSP with no third-party domain, minimal local storage, no content reproduction concerns.
- In-memory rate limiting: a single `app` instance; counters reset on restart, which is acceptable for a small circle of users.
- Security and cache headers through the route rules of Nitro rather than a middleware: Nitro serves the static assets before any middleware runs.
- CSP hashes of the shell computed when it is rendered, and at prerendering for the shell served as a static file: Nuxt renders the shell of an SPA on each request, and the prerendered shell is the only build output that holds one.
- Every error under `/api` uses the JSON error format, `404 not_found` and `405 method_not_allowed` included; any error outside `/api` shows the Nuxt error page: decision of the project owner (2026-12-10).
- On mobile, the More tab opens a sheet listing Sources, Preferences and About rather than a page: decision of the project owner (2026-12-11). The sheet is a native modal `<dialog>`, which traps the focus and closes on Escape and on the back gesture of Android. French labels of the tabs, also decided by the project owner: Flux, Recherche, Favoris, Historique, Plus.
- Interface language detected by the app rather than by @nuxtjs/i18n: PREF-08 reads only the first language of the browser.
- Tailwind CSS for styling, with native CSS as a complement: decision of the project owner (2026-12-10). The design tokens exist once in code, in `@theme`, derived from DESIGN.md.
