# Veyro — Functional specifications

Veyro is a progressive web app (PWA) for tech news monitoring. It aggregates, on the server, articles published by public tech sources and presents them in a continuous vertical feed, in the manner of a social network, without any user account.

Related documents: [architecture](architecture.md), [development](development.md), [deployment](deployment.md).

Requirements carry an identifier (`FEED-04`, `PREF-06`...) cited by the technical documentation and by test titles.

## 1. Scope

### 1.1 Audience

- A small circle: a few people who know the URL. Veyro is neither promoted nor indexed by search engines, but remains reachable by anyone who has the URL.

### 1.2 In scope

- Vertical news feed, the default page at launch.
- Search across all articles in the database.
- History, favorites, source list, preferences, About page.
- Offline operation on data already present in the browser.
- Interface in French and English.

### 1.3 Out of scope

- Accounts, sign-in, sync between devices. Only the export/import of favorites transfers data from one device to another.
- Scraping: Veyro never downloads an article page. Only the sources' RSS/Atom feeds and public APIs are queried, excerpts included.
- Article images, full content, built-in reader.
- User-added sources: the catalog is defined in code.
- Push notifications, usage analytics, third-party error tracking, advertising.

## 2. Glossary

| Term           | Definition                                                                                                 |
| -------------- | ---------------------------------------------------------------------------------------------------------- |
| Source         | Site or service whose articles Veyro collects through an RSS/Atom feed or a public API. Defined in code.   |
| Article        | Link to content published by a source, with a title, an optional excerpt, a date and a source.             |
| Theme          | Category assigned to a source in code: dev, security, AI, open source, infra, tech news.                   |
| Feed session   | Run through the feed between two starts (FEED-01). A session freezes a shuffle order and a reference time. |
| Reference time | Server time when the session starts.                                                                       |
| Recent window  | The 72 hours preceding the reference time.                                                                 |
| Seen           | Article displayed for at least 2 seconds in the feed (FEED-08) or opened from any screen (ART-06).         |
| Reserve        | Unseen articles downloaded ahead of time for the current session, readable offline.                        |
| Cold start     | Loading the app while it was not in memory: opening a killed PWA, a new tab, a page reload.                |

## 3. Principles

- P-01 No account. All user-specific data (preferences, seen articles, history, favorites, reserve) is stored only in the user's browser.
- P-02 The server keeps no user data. The preferences and the list of recently seen articles sent with a feed request are used to process it; they are neither stored nor logged.
- P-03 The server database is disposable. It only holds aggregated articles and the technical collection state, both rebuildable by a new collection. User data survives a database wipe (ART-04).
- P-04 Aggregation happens on the server only: sources do not allow calls from a browser (CORS).
- P-05 Veyro is frugal towards sources (AGG-02).

## 4. Source catalog

| Identifier              | Name                  | Root URL                           | Access        | Language | Themes           |
| ----------------------- | --------------------- | ---------------------------------- | ------------- | -------- | ---------------- |
| `hacker-news`           | Hacker News           | https://news.ycombinator.com       | API (Algolia) | EN       | dev, tech news   |
| `lobsters`              | Lobsters              | https://lobste.rs                  | API (JSON)    | EN       | dev              |
| `dev-community`         | DEV Community         | https://dev.to                     | API (Forem)   | EN       | dev              |
| `journal-du-hacker`     | Journal du Hacker     | https://www.journalduhacker.net    | RSS           | FR       | dev, open source |
| `ars-technica`          | Ars Technica          | https://arstechnica.com            | RSS           | EN       | tech news        |
| `the-register`          | The Register          | https://www.theregister.com        | RSS           | EN       | infra, tech news |
| `techcrunch`            | TechCrunch            | https://techcrunch.com             | RSS           | EN       | tech news        |
| `the-verge`             | The Verge             | https://www.theverge.com           | Atom          | EN       | tech news        |
| `le-monde-informatique` | Le Monde Informatique | https://www.lemondeinformatique.fr | RSS           | FR       | infra, tech news |
| `zdnet-fr`              | ZDNet France          | https://www.zdnet.fr               | RSS           | FR       | infra, tech news |
| `linuxfr`               | LinuxFr.org           | https://linuxfr.org                | Atom          | FR       | open source      |
| `cert-fr`               | CERT-FR (ANSSI)       | https://www.cert.ssi.gouv.fr       | RSS           | FR       | security         |
| `krebs-on-security`     | Krebs on Security     | https://krebsonsecurity.com        | RSS           | EN       | security         |
| `simon-willison`        | Simon Willison        | https://simonwillison.net          | Atom          | EN       | AI, dev          |
| `github-blog`           | GitHub Blog           | https://github.blog                | RSS           | EN       | dev              |
| `infoq`                 | InfoQ                 | https://www.infoq.com              | RSS           | EN       | dev, infra       |
| `korben`                | Korben                | https://korben.info                | RSS           | FR       | tech news        |
| `developpez`            | Developpez.com        | https://www.developpez.com         | RSS           | FR       | dev              |
| `wordpress-news`        | WordPress News        | https://wordpress.org              | RSS           | EN       | dev, open source |

- SRC-01 Each source has exactly one language and one or more themes, declared in code.
- SRC-02 Hacker News: only stories that reached a score of 250 and were published within the last 72 hours are collected. A story enters Veyro at the first collection after it crosses the threshold.
- SRC-03 DEV Community: only articles from the last 3 days with at least 50 reactions are collected.
- SRC-04 The other sources are collected unfiltered: every item present in their feed.
- SRC-05 Aggregator sources (Hacker News, Lobsters, Journal du Hacker): the article points to the submitted external link and carries a secondary link to the discussion page. An item without an external link (Ask HN, for example) points to its discussion page and has no separate discussion link.
- SRC-06 Adding or removing a source is done in code and takes effect at the next deployment. An added source is active for every user (PREF-02). Articles from a removed source are no longer served, neither in the feed nor in search; they remain in users' favorites and history.

## 5. Articles

- ART-01 An article has: a title, the source name, a publication date, a plain-text excerpt (500 characters at most, absent if the source provides none), a link to the original, and a discussion link when available (SRC-05). No image, no HTML.
- ART-02 The publication date is the one provided by the source. When missing or in the future, it is replaced by the collection date.
- ART-03 Deduplication: two items with the same normalized URL are the same article. The source collected first wins; the duplicate is ignored entirely, discussion link and popularity included. The source that collected the article only refreshes its popularity when it exposes it again (ART-09). Normalization ignores the scheme (`http`/`https`), the `www.` prefix, the fragment and tracking parameters (`utm_*` and equivalents).
- ART-04 An article's identifier is derived from its normalized URL. It is identical from one collection to the next, including after a database wipe: seen articles, history and favorites remain valid.
- ART-05 On every screen that displays an article (feed, search, history, favorites), the article offers: open the original, open the discussion (if available), favorite, share.
- ART-06 Opening the original or the discussion opens the link in a new tab (in the system browser for the installed app), immediately marks the article as seen and adds it to the history, whatever the screen of origin.
- ART-07 Favorite is a toggle. Adding one stores in the browser a full copy of the article (ART-01), independent of the server database.
- ART-08 Share uses the device's native share sheet (Web Share API) with the title and the URL of the original. When native sharing is unavailable, the URL is copied to the clipboard with a visible confirmation; if copying fails, the URL is shown in a selectable field.
- ART-09 Popularity: an article has a popularity when its source exposes a count of votes, or of comments when it has no votes: the points of Hacker News, the score of Lobsters, the reactions of DEV Community, the comments of Ars Technica and Krebs on Security. The other sources expose none, and their articles have no popularity. The count is refreshed at every collection where the source still exposes the article; when it no longer does, the last count read is kept. The popularity is a level from 1 to 3, the percentile rank of the count among the articles of the same source in the database: the share of them with a lower count, plus half of those with the same count. Level 3 from the 80th percentile, level 2 from the 50th, level 1 below. A source with fewer than 10 articles with a count gives no level, and none of its articles has a popularity.

## 6. Pages and navigation

| Page        | Route        | Role                                |
| ----------- | ------------ | ----------------------------------- |
| Feed        | `/`          | Default page at launch (section 7). |
| Search      | `/search`    | Section 8.                          |
| History     | `/history`   | Section 9.                          |
| Favorites   | `/favorites` | Section 10.                         |
| Sources     | `/sources`   | Section 11.                         |
| Preferences | `/settings`  | Section 12.                         |
| About       | `/about`     | Section 16.                         |

- NAV-01 Every page is reachable from every other page. The layout of the navigation is left to the design phase.
- NAV-02 Leaving the feed and coming back keeps the session and the position in the feed.

## 7. Feed

### 7.1 Sessions

- FEED-01 A new session starts only on a cold start with the network available, and through the Refresh action of the end screen (FEED-12). Returning to the foreground and navigating between pages do not start a session.
- FEED-02 Cold start without network: no session starts; the feed presents the existing reserve, minus the articles seen since.
- FEED-03 Starting a session replaces the reserve. Articles collected after the reference time do not appear in the session; they will appear in the next one.

### 7.2 Order

- FEED-04 Phase 1: the unseen articles of the recent window, in a random order weighted by freshness. The more recent an article, the more likely it is to come early: an article 24 hours older has half the weight (24-hour half-life). The order is fixed for the whole session.
- FEED-05 Phase 2: once phase 1 is exhausted, the unseen articles published before the recent window, from newest to oldest, down to the retention limit (AGG-03).
- FEED-06 Both phases only present articles visible under the preferences (PREF-06).
- FEED-07 A seen article is never offered again in a later session. Within the current session, the user can go back to articles already displayed.

### 7.3 Reading

- FEED-08 An article becomes seen when it is the current article of the feed for 2 continuous seconds, with the app in the foreground. The timer restarts from zero if the article changes or if the app goes to the background. A seen article enters the history (HIST-01).
- FEED-09 Touch: one article at a time, full screen. Swiping up moves to the next article, swiping down goes back to the previous one. The browser's native pull-to-refresh is disabled in the feed.
- FEED-10 Desktop: one mouse wheel or trackpad gesture moves exactly one article forward or back; the up/down arrow keys and Page Up/Page Down do the same.

### 7.4 Reserve and states

- FEED-11 While the network is available, the app maintains a reserve of at most 200 unseen articles for the session. The first article is displayed as soon as the first batch arrives; the reserve fills up in the background.
- FEED-12 When both phases are exhausted, the feed shows an end screen ("you've seen it all") with a Refresh action that starts a new session.
- FEED-13 Without network and with the reserve exhausted, the feed shows an "offline" state, distinct from the end screen. Loading resumes automatically when the network returns, in the same session.
- FEED-14 If the preferences leave no source visible, the feed shows a dedicated empty state that links to the Sources and Preferences pages.
- FEED-15 A change of preferences during the session applies immediately to the reserve and to subsequent loads, without restarting the session.
- FEED-16 On a server error, the feed continues on the reserve. If the reserve is empty, it shows an error state with a Retry action.

### 7.5 Cover

- FEED-17 The cover of an article with a popularity (ART-09) shows it after the date, as a gauge of three bars with as many filled as its level. An article without popularity shows nothing in its place. Search, History and Favorites do not show it, and the copies of History and Favorites do not keep it.

## 8. Search

- SEARCH-01 Search covers the title and excerpt of every article in the database, that is the last 90 days (AGG-03). It is case-insensitive and accent-insensitive, and recognizes word variants (plurals, conjugations) according to the source's language, French or English.
- SEARCH-02 Syntax: words separated by spaces (all required), quotes for an exact phrase, `-word` to exclude a word, `or` between two words for either one.
- SEARCH-03 Results are sorted by relevance; a match in the title weighs more than a match in the excerpt. At equal relevance, the most recent article comes first.
- SEARCH-04 Optional filters, combinable: one or more sources; a language (all, FR or EN); one or more themes (an article matches if its source carries at least one of the chosen themes).
- SEARCH-05 Preferences do not apply to search: it covers the whole database, including disabled sources, disabled languages and themes, excluded keywords and seen articles.
- SEARCH-06 The query is 2 to 200 characters long. It is sent after 300 ms without typing or on submit. Results arrive in pages of 20, loaded on scroll, up to 500 results.
- SEARCH-07 No results: a dedicated message is displayed.
- SEARCH-08 Without network, the page displays a "connection required" message. No local search is performed.

## 9. History

- HIST-01 The history lists seen articles (FEED-08, ART-06), from most recently seen to oldest.
- HIST-02 An article seen again moves back to the top; it never appears twice.
- HIST-03 The history keeps at most 500 articles; beyond that, the oldest are deleted.
- HIST-04 The Clear all action, after confirmation, empties the list. It does not touch the set of seen articles used by the feed: seen articles do not reappear.
- HIST-05 There is no individual deletion.
- HIST-06 Each entry is a local copy of the article: the history can be browsed offline and after a server database wipe.
- HIST-07 No action resets the set of seen articles; only clearing the site data in the browser does.

## 10. Favorites

- FAV-01 The page lists favorites, from most recently added to oldest. Each favorite is a full local copy of the article (ART-07), viewable offline and after a server database wipe.
- FAV-02 A favorite is removed with the article's favorite button, on any screen.
- FAV-03 The Clear all action, after confirmation, empties the favorites.
- FAV-04 Export: the Favorites page downloads a JSON file named `veyro-favorites-YYYY-MM-DD.json` containing every favorite. Format in [architecture](architecture.md#favorites-export-format).
- FAV-05 Import: the Favorites page accepts a file exported by Veyro and merges it without duplicates; for a given article, the favorite already present is kept. A summary states the number of favorites imported and already present. An invalid file is rejected entirely, with an error message, and nothing is imported.
- FAV-06 When the first favorite is added, the app asks the browser for persistent storage, which reduces the risk of automatic eviction without removing it.

## 11. Sources page

- SRCP-01 The page lists the catalog (section 4): name, root URL as a link, access type (RSS, Atom, API), language, themes, and an on/off switch.
- SRCP-02 The switch sets the "active sources" preference (PREF-02).
- SRCP-03 A source that is active but hidden by the language or theme preferences carries a "hidden by your preferences" note.
- SRCP-04 The page works offline: the catalog is bundled in the app.

## 12. Preferences

- PREF-01 Preferences are stored in the browser. The Preferences page sets article languages, themes, excluded keywords, the interface language, and gives access to installation (PWA-04). Source activation is set on the Sources page.
- PREF-02 Active sources: all by default. The user disables sources; a source added to the catalog is active by default.
- PREF-03 Article languages: FR and EN, both active by default.
- PREF-04 Themes: dev, security, AI, open source, infra, tech news, all active by default. A theme added in code is active by default. A source is visible if at least one of its themes is active.
- PREF-05 Excluded keywords: empty list by default, 50 entries at most, 1 to 50 characters each. An entry is a word or a multi-word phrase. It hides an article if it appears as a whole word in its title or excerpt, ignoring case and accents: "Java" hides "Java 21" but not "JavaScript". Duplicates are ignored.
- PREF-06 An article is visible in the feed if its source is active, if its source's language is active, if at least one of its source's themes is active, and if no excluded keyword matches.
- PREF-07 Only feed requests send the filtering preferences to the server, together with the list of articles seen in the recent window (P-02). Other requests do not send them.
- PREF-08 Interface language: French or English. By default, French if the browser language starts with `fr`, English otherwise. It is never used to filter articles.

## 13. Offline and PWA

- PWA-01 Veyro is installable as an app (manifest, service worker) and served exclusively over HTTPS.
- PWA-02 Behavior without network:

| Page                        | Without network                              |
| --------------------------- | -------------------------------------------- |
| Feed                        | Session reserve (FEED-02, FEED-13).          |
| Search                      | "Connection required" message (SEARCH-08).   |
| History, Favorites          | Complete, export included; import works too. |
| Sources, Preferences, About | Complete.                                    |

- PWA-03 Silent update: a new version is downloaded in the background and becomes active at the next cold start, once every window of the app is closed. No prompt is shown.
- PWA-04 Discreet installation prompt. On Android and desktop Chromium, an Install button appears in Preferences when the browser allows it. On iOS/iPadOS Safari, outside the installed app, a non-blocking banner explains on first launch the "Share > Add to Home Screen" steps; once dismissed it does not come back, and the same instructions remain available in Preferences. Rationale: Safari clears the storage of a non-installed site after 7 days without a visit, favorites included.

## 14. Aggregation

- AGG-01 The aggregation service collects sources every hour, and once at startup.
- AGG-02 Frugality: each source has a minimum interval between two collections, defined in code, 60 minutes by default when the source publishes no limit. Veyro never sends two simultaneous requests to the same site, uses conditional requests (content is only re-sent if it changed), honors the delays imposed by a source that asks for them, backs off after each failure (up to 24 hours), and identifies itself with Veyro's URL.
- AGG-03 Retention: an article is deleted 90 days after its publication date. The purge runs every night.
- AGG-04 The failure of one source does not affect the others; its already collected articles are still served.
- AGG-05 An article published by a source appears in Veyro at most about one hour after it is present in the source's feed, except for a failing source or one under an imposed delay.
- AGG-06 After a database wipe, the collection at startup repopulates Veyro with what the sources still expose, often a few days' worth; the feed and search are limited accordingly until retention builds up again.

## 15. Languages

- I18N-01 Every interface text exists in French and English.
- I18N-02 Articles are displayed in their original language, without translation. Source names are not translated; theme names are.
- I18N-03 Dates are displayed according to the interface language and the browser's time zone.

## 16. About and privacy

- ABOUT-01 The About page states: the publisher (identity, or for a non-professional individual, a statement that their identity has been provided to the host) and a means of contact; the host (name, address, and its phone number, or the means of contact it publishes when it publishes no phone number); a privacy note; the list of credited sources with their links.
- ABOUT-02 The privacy note states: no account, no tracking, no third-party cookies, no third-party resources loaded; preferences and recently seen articles sent with feed requests without being kept; standard technical logs of the web server.
- ABOUT-03 Veyro asks search engines not to index it.

## 17. Platforms

- PLAT-01 Supported and tested platforms, current and previous versions: Android (Chrome), iOS and iPadOS (Safari, browser and installed app), desktop Chromium (Chrome, Edge).
- PLAT-02 Firefox and Safari on macOS are not officially supported. Nothing is blocked there and the fallbacks apply (ART-08), but they are not tested.

## 18. Non-functional requirements

- NFR-01 The API limits the number of requests per IP address. Beyond that, the app shows a message stating the delay before retrying; the reserve remains readable.
- NFR-02 Sizing: a few concurrent users, a single VPS.
- NFR-03 The app loads no third-party resources (font, script, image, analytics): everything is served by Veyro.
- NFR-04 Data stored in the browser is bounded: reserve of 200 articles, history of 500 articles, seen articles kept 90 days after their publication. Only favorites are unbounded.

## Appendix A. Clarifications of the initial brief

| Initial statement                                        | Adopted specification                                                                                                                           |
| -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| "Swipe down to move to the next article"                 | The finger swipes up (the vertical feed convention); swiping down conflicted with the browser's native pull-to-refresh (FEED-09).               |
| "Continuous news feed, endless"                          | Finite feed: two phases, then an end screen with Refresh (FEED-04, FEED-05, FEED-12).                                                           |
| "Service that runs at night and/or at regular intervals" | Hourly collection and at startup; only the purge runs at night (AGG-01, AGG-03).                                                                |
| "Per-source limit defined in code?"                      | Yes: a minimum interval per source, 60 minutes by default (AGG-02).                                                                             |
| "Preferences sent back to the server with every request" | Preferences defined (section 12) and sent only with feed requests; search ignores them (PREF-07, SEARCH-05).                                    |
| "Never anything to scrape"                               | Confirmed, including for images and excerpts: no article page is downloaded (section 1.3).                                                      |
| "Source list: at least name + root URL"                  | Plus access type, language, themes and activation (SRCP-01).                                                                                    |
| "A Nuxt SPA service for the front end"                   | The API is served by the same Nuxt service (Nitro); the aggregator is a separate service. Details in [architecture](architecture.md).           |
| Expected GitHub secrets                                  | `GITHUB_TOKEN` is provided automatically; `DB_PASSWORD`, `DEPLOY_PATH` and `SSH_KNOWN_HOSTS` are added. Details in [deployment](deployment.md). |
