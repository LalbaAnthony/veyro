---
name: add-source
description: Add a news source (RSS feed, Atom feed or public JSON API) to Veyro's catalog and aggregator, end to end. Vets the endpoint against the fetch policy, settles the user-visible choices with the project owner, then updates the shared catalog, the collection registry, the recorded fixture, the tests that pin the catalog and every document that counts the sources, and checks a real collection. Use whenever someone wants to add, integrate or start collecting a site, blog, feed or API in the Veyro feed, or asks whether a site could become a source, including French phrasings such as "ajouter une source", "nouvelle source", "ajoute le flux RSS de", "intègre ce blog au feed". Not for removing a source, nor for adding a theme or an article language.
---

# Add a source

A source lives in two places that must agree: the catalog (`shared/catalog/sources.ts`, bundled in the client: feed filters, Sources page, About credits, Search filters) and the collection registry (`server/sources/registry.ts`: endpoint, adapter, interval). Around them sit a recorded fixture, a few tests that pin the catalog, and documents that state the number of sources. `docs/architecture.md`, "Adding a source", gives the short list; this skill is the complete one, with the traps found in the code.

Adding a source is a feature: work on a `feat/<id>-source` branch from `develop`.

## 1. Vet the endpoint

Veyro only reads public RSS 2.0 and Atom 1.0 feeds and public JSON APIs; it never downloads an article page (specifications, 1.3). A site with neither is not a source. A source that needs an API key needs an aggregator environment variable (`server/validation/env.ts`, `.env.example`, Compose, deployment secrets): stop and ask before going that way.

Find the endpoint in the home page (`<link rel="alternate">` of type `application/rss+xml` or `application/atom+xml`) or in the site's documentation. When the site offers several feeds (whole site, a section, a category), list them for the owner: Ars Technica, for example, is collected through its technology section only.

Fetch it the way the aggregator does (`server/aggregator/fetch.ts`), into the scratchpad:

```bash
curl -sS -L --proto '=https' --proto-redir '=https' --max-redirs 5 --max-time 15 \
  -A 'VeyroBot/1.0 (+https://veyro.dev-it.app)' \
  -H 'Accept: application/rss+xml, application/atom+xml, application/json;q=0.9, application/xml;q=0.9, text/xml;q=0.9, */*;q=0.1' \
  -D <scratch>/headers.txt -o <scratch>/body \
  -w '%{http_code} %{url_effective} %{size_download}\n' '<endpoint>'
```

The format is the root element of the body, never the URL nor the `Content-Type`: `<rss version="2.0">` is `rss`, `<feed xmlns="http://www.w3.org/2005/Atom">` is `atom`, a JSON body is an API. The Register serves RSS from `headlines.atom`, The Verge serves Atom from `rss/index.xml`. RSS 1.0 (`<rdf:RDF>`), JSON Feed or any other format has no adapter: stop and ask, a new generic adapter is a design change.

Blocking checks:

| Check                                                                                       | Enforced by                                                                                                                        |
| ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Final status 200, every hop over HTTPS, at most 5 redirects, within 15 s, body under 5 MiB | Fetch policy, `server/aggregator/fetch.ts`                                                                                         |
| The endpoint host is not the endpoint host of another registry entry                        | `tests/unit/server/sources/registry.test.ts`; the collection pool never sends two requests to one host                             |
| The site has a root URL `https://<host>`, without a path or a trailing slash                | `tests/unit/shared/catalog/catalog.test.ts` (`^https:\/\/[a-z0-9.-]+$`)                                                            |
| The articles are in French or English                                                       | `articles_language_check` (`server/db/schema.ts`), full-text configuration per language (`server/db/articles.ts`), `LANGUAGES`      |
| The source fits the existing themes (`shared/catalog/themes.ts`)                            | A new theme changes the API contract, the preferences and the i18n messages: stop and ask                                          |
| Every item has a structure the adapter reads, a title and an http(s) link                   | Invalid items are skipped, `normalizeFeedItem` drops the others, and the generic adapter test requires zero of both on the fixture |

Also report, without blocking:

- Items without a date: ART-02 gives them the collection date.
- Items with neither summary nor content: no excerpt (ART-01).
- The number of items and their date range, hence the publishing rate: a high-volume source takes a large share of the feed.
- `ETag` or `Last-Modified` in the headers: conditional requests (AGG-02). Their absence is allowed.
- Items that link off-site and carry a discussion page: an aggregator in the sense of SRC-05. An RSS `<comments>` becomes the discussion link.
- Overlap with a source already collected: the source collected first keeps the article (ART-03).

Quick reads of the body: `head -c 800 <scratch>/body` for the root element, `grep -c '<item[ >]'` or `grep -c '<entry[ >]'` for the count, `grep -o '<pubDate>[^<]*'` (or `<published>`, `<updated>`) for the range.

## 2. Settle the user-visible choices

Everything in the catalog entry shows in the app. These are the owner's decisions: write a proposal with the evidence of step 1, and get an answer on every point the request did not settle before writing code.

| Choice            | Notes                                                                                                                                                                                                                                        |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Identifier        | Kebab-case of the name. Permanent: stored in `articles.source_id` and in the browsers (disabled sources, favorites, history); renaming it later is a removal plus an addition (SRC-06).                                                       |
| Name              | As the site writes it, never translated (I18N-02). The longest today is Le Monde Informatique (21 characters): a longer one needs a look at the Sources and About pages on a 320 px screen.                                                  |
| Language          | `fr` or `en`, from the articles, not from the site's interface.                                                                                                                                                                              |
| Themes            | One or more identifiers of `THEMES`, written in alphabetical order, as in the rest of the catalog.                                                                                                                                         |
| Position          | `SOURCES` is the display order of every list of sources; the table of the specifications follows it.                                                                                                                                         |
| Endpoint          | When the site has several feeds.                                                                                                                                                                                                             |
| Collection filter | None by default (SRC-04). A filter (score, reactions, time window) is a new business rule with its own requirement, like SRC-02 and SRC-03.                                                                                                  |
| Popularity        | Whether the cover shows a popularity gauge (FEED-17): the count of votes, or of comments when there are none, that the source exposes. The `rss` adapter reads `slash:comments` on its own; an API maps its count in its adapter. ART-09 lists the sources. |

## 3. Write the code

1. `shared/types/catalog.ts`: add the identifier to `SourceId`, at its catalog position.
2. `shared/catalog/sources.ts`: the entry, at its position. `access` is the real format, `rss`, `atom` or `api`; the registry test requires `rss` for the `rss` adapter, `atom` for `atom`, `api` for every other adapter.

   ```ts
   { id: 'example-blog', name: 'Example Blog', url: 'https://example.com', access: 'rss', language: 'en', themes: ['dev', 'infra'] },
   ```

3. `server/sources/registry.ts`: `feed('<id>', '<endpoint>', '<adapter>')` at the same position. Comment any surprise, as for The Register (`// Serves RSS 2.0 despite the extension.`). The `feed` helper gives the 60-minute default; when the source publishes a stricter limit (AGG-02), write a `RegistryEntry` literal with its `minIntervalMinutes` and cite the limit.
4. For an aggregator in the sense of SRC-05, add the identifier to `SEED_AGGREGATOR_SOURCES` (`server/db/seeder.ts`), so that its fake articles carry a discussion link too; for a source with a popularity (ART-09), to `SEED_POPULARITY_SOURCES`, so that they carry one.
5. For a JSON API or a collection filter, read `references/api-adapter.md` first.
6. Record the fixture: copy the body fetched in step 1 to `tests/fixtures/sources/<id>.xml` for `rss` and `atom`, `<id>.json` for an API (`fixtureOf` in the adapter test picks the extension from the adapter). Keep the bytes as served, without reformatting or trimming: the fixtures are real responses, and no test reaches the network.

## 4. Update the tests that pin the catalog

Most tests derive from `SOURCES` and `REGISTRY` and follow on their own: the generic adapter test (`describe.each(REGISTRY)` in `tests/unit/server/aggregator/adapters.test.ts`) runs on the new fixture, and the registry test checks that the catalog and the registry match. These do not:

| File                                                            | Change                                                                                                                 |
| --------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `tests/unit/shared/catalog/catalog.test.ts`                     | The ordered list of identifiers, and the count in the title.                                                           |
| `tests/unit/server/db/seeder.test.ts`                           | The count in the title, and the floor of `toBeGreaterThanOrEqual(33)`: `Math.floor(600 / <count>)`, 31 for 19 sources. |
| `tests/integration/server/db/seeder.test.ts`                    | The count in the title and in `toHaveLength`.                                                                          |
| `tests/e2e/settings.spec.ts`, `tests/e2e/accessibility.spec.ts` | The `toHaveCount` of the About credits.                                                                                |
| `tests/unit/server/search/page.test.ts`                         | The `themes` expectations, in catalog order, when the new source carries one of the themes they filter on.             |
| `tests/unit/server/aggregator/adapters.test.ts`                 | The comment that dates the recordings, when the new fixture is recorded on another day; `POPULARITY_SOURCES`, when the fixture carries a count (ART-09), which the generic test otherwise rejects. |

The table drifts; the grep does not. It lists every hardcoded count, from the count on `develop`, with a few unrelated hits to skip (a height in pixels) and without the seeder floor above:

```bash
N=$(git show develop:shared/catalog/sources.ts | grep -c "^  { id: '")
grep -rnE "\b$N ((public|tech) )*(sources|rows)\b|\($N\)" --include=*.md --include=*.ts --include=*.vue --include=*.json \
  --exclude-dir={node_modules,.nuxt,.output,dist,test-results,.git} .
```

Add a test to the `source-specific mappings` block when the source has a quirk the generic test does not show: a format that contradicts the endpoint (The Register, The Verge), a discussion link (Journal du Hacker), content without a summary (LinuxFr). Titles cite the requirement, such as `(SRC-04)` or `(SRC-05)`.

When the generic test fails on the new fixture, find out why before changing anything:

- `reads every item`: an item is invalid, or has no title or link. Production would skip it, but the fixture must be clean: tell the owner, and never edit the recorded body to hide it.
- `produces plain text`: markup left in a title or an excerpt. Text escaped twice by the source is legitimate (the `<video>` of LinuxFr); markup really left means the normalization misses a case, a fix in `server/aggregator/normalize.ts` with its own test.
- `keeps the publication date`: every fixture runs at `NOW = 2026-12-11T00:00:00Z`. Later dates are clamped to `NOW` (ART-02), so a recent recording passes; an item dated more than a year before `NOW` fails. Check whether the feed really serves such old items and tell the owner.

## 5. Update the documents

In the same change, as the AGENTS.md workflow requires:

- `docs/specifications.md`, section 4: the row of the table at its position. Access `RSS`, `Atom` or `API (<kind>)`; language `FR` or `EN`; themes by their names, in the order of their identifiers: `ai` is AI, `news` is tech news, `oss` is open source, the others keep their identifier. A filter gets its requirement next to SRC-02 and SRC-03; an aggregator joins the list of SRC-05.
- `docs/architecture.md`, "Collection registry": the row of the table (endpoint, adapter, notes such as a misleading extension or a mapping).
- `docs/specifications.md`, ART-09: the source in the list of those with a popularity, when it exposes a count.
- Every count the grep of step 4 finds in a document: `README.md`, the overview of `AGENTS.md`, `PRODUCT.md` (twice), the rows of the Sources panel in `DESIGN.md`, the seeder in `docs/development.md`, and `.impeccable/surfaces/app-pages-sources-vue.md` (the count, the About tagline in both languages, and its 21-character note when the name is longer).
- Leave `docs/delivery-plan.md`: it breaks down the initial delivery and does not describe the current catalog.

## 6. Verify

On the host:

```bash
npx vitest run tests/unit/server/aggregator/adapters.test.ts -t "<id>"
npx vitest run --project unit --project app
npm run lint
npm run typecheck
```

The integration project needs PostgreSQL, the dev stack has it:

```bash
docker compose --profile dev exec app-dev npm test
```

The end-to-end tests check the About credits: `npm run build && npm run test:e2e`, with `DATABASE_URL` and `PUBLIC_URL` set.

Then a real collection. Under `docker compose --profile dev up --watch`, `aggregator-dev` restarts on the change and collects at startup; the new source has no `source_states` row, so it is due at once. Its log line must show `"status":"ok"`, a positive `fetched` and a positive `inserted`:

```bash
docker compose --profile dev logs aggregator-dev | grep '"sourceId":"<id>"'
# When the stack was not watching:
docker compose --profile dev exec aggregator-dev npm run aggregate
```

Finally, open the Sources page and Search, filtered on the new source, at `http://localhost:<PORT>`.

## Report

Give the evidence of step 1 (format, item count, date range, missing dates or excerpts, conditional headers), the choices the owner made, the log line of the first collection, and the result of every check, failures included.
