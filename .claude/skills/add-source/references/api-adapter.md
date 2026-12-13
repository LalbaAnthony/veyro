# JSON API sources and collection filters

Read when the source is a JSON API rather than an RSS or Atom feed, or when it gets a collection filter. The three existing API adapters are the models: `hn-algolia` (filter and time window), `lobsters` (discussion link), `forem` (filter on a count).

The thresholds of a filter and the wording of its requirement are business rules, settled with the owner in step 2 of the skill; the code below is an implementation choice.

## Schema

`server/validation/apis.ts`, the only place that reads the raw JSON (AGENTS.md, "Conventions"):

- A `z.looseObject` with only the fields the adapter reads, so that a field the API adds or drops elsewhere breaks nothing. Optional fields are `.nullish()`.
- A `parse<Name>(body)` function built on the existing helpers: `parseList` for a top-level array, a response schema such as `hnResponseSchema` for a wrapped list, then `parseItems`. An invalid item is skipped and counted; only a body that is not the expected document throws, which fails the source for this collection (AGG-04).
- A comment with the URL of the API documentation, as for the existing schemas.

`server/types/apis.ts`: `export type <Name> = z.infer<typeof <name>Schema>`, imported elsewhere with a top-level `import type`.

## Adapter

`server/aggregator/adapters.ts`, a `FeedParser`: `(body, now) => { items, invalid }`, one `FeedItem` per kept item.

- Plain text from JSON goes through `plainText()`: the normalization reads every title and excerpt as HTML, so `<div>` in a title must arrive escaped to stay text. A field that is HTML in the API (`story_text` of Hacker News) is passed as is.
- `nonEmpty()` turns empty strings into `null`, so that an empty URL or description counts as missing.
- Discussion link (SRC-05): an item with an external link has `link` set to it and `discussionLink` set to its discussion page; an item without one has `link` set to its discussion page and `discussionLink` set to `null`.
- `summaryHtml` takes the summary, `contentHtml` the full content when the API returns it; the normalization makes the 500-character excerpt and never stores the content.
- `popularity` takes the count of votes, or of comments when the API has no votes, read with `.nullish()` so that an item without it is kept; `null` when the API exposes neither (ART-09). The insert function drops a count outside the bounds of its column.

Then register the adapter name in three places; the compiler catches the first two:

1. The `FeedAdapter` union, `server/types/aggregator.ts`.
2. The `ADAPTERS` record, whose `satisfies Record<FeedAdapter, FeedParser>` fails on a missing key.
3. The `ACCESS` map of `tests/unit/server/sources/registry.test.ts`, as `'api'`.

The catalog entry takes `access: 'api'`, and the specifications show it as `API (<kind>)`, such as `API (Algolia)`.

## Collection filter

- Thresholds are constants in `server/sources/filters.ts`, each under a comment that cites its requirement.
- The adapter applies every part of the filter that the response lets it check, even when the endpoint already narrows the query: Hacker News does both, and the tests check the adapter. A part that only the API can apply, such as `top=3` for DEV Community, stays in the endpoint, under a comment.
- A time window makes the endpoint a function `(now: Date) => string`, which `endpointAt` resolves at each collection; build it with `URL` and `searchParams`, as `hackerNewsEndpoint` does.
- The requirement goes in section 4 of the specifications, next to SRC-02 and SRC-03, and SRC-04 keeps meaning "every other source is unfiltered".

## Tests

In `tests/unit/server/aggregator/adapters.test.ts`, a `describe` block per adapter, as for Hacker News, Lobsters and DEV Community:

- The recorded fixture: the number of items kept, and the mappings that matter (link, discussion link).
- Synthetic bodies built by a small helper (`hit()`, `article()`): the filter on both sides of each threshold, both SRC-05 branches, and `<` or `&` in a title that stay text.
- For an endpoint function, a test in `tests/unit/server/sources/registry.test.ts` that reads its URL at the fixed `NOW`, like the Hacker News one.

Titles cite the requirements, such as `(SRC-05)` or the new filter's identifier.

## Documents

- `docs/architecture.md`, "Collection registry": the row, with its mappings in the last column (url, discussionUrl, excerpt, date, popularity), as for the three API sources.
- `docs/architecture.md`, "Collecting a source", step 5, already covers JSON APIs and needs no change.
