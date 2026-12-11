# UI affordance audit — 2026-12-11

- App: http://localhost:3000 (`app-dev` service); fixes verified on the production build served locally
- Commit: a72b113, with uncommitted changes
- Viewports: desktop 1440 × 900, mobile 390 × 844
- Theme: default
- Account: none, the app has no account
- Interactions: disposable environment, actions triggered (favorites, history, sources switched off, excluded keywords, lists cleared)
- Fixes: 2026-12-11 (F1, F3, F4 in part); F2 and F5 stay `open` by decision of the project owner (2026-12-11): the Favorite button of list rows stays icon-only, and external links get no ↗ indicator

## Summary

| Severity | Findings | open | fixed | partial | not fixed | no longer reproduced |
| --- | --- | --- | --- | --- | --- | --- |
| [BLOCKER] | 0 | 0 | 0 | 0 | 0 | 0 |
| [WARN] | 4 | 1 | 2 | 1 | 0 | 0 |
| [NITPICK] | 1 | 1 | 0 | 0 | 0 | 0 |

## Pages

| Route | Audited URL | Viewports |
| --- | --- | --- |
| `/` | `/` | desktop, mobile |
| `/search` | `/search` | desktop, mobile |
| `/favorites` | `/favorites` | desktop, mobile |
| `/history` | `/history` | desktop, mobile |
| `/sources` | `/sources` | desktop, mobile |
| `/settings` | `/settings` | desktop, mobile |
| `/about` | `/about` | desktop, mobile |

Opened besides the pages: the More sheet, the filters sheet of Search, the overflow menu of a list row, the confirmation dialog of Clear all, the loading states of Search and of the Feed.

### Not audited

- No route: the app has no dynamic route and no protected page.

### Not observed

- Touch emulation: the browser tool only resizes the window. The behavior without hover is judged from the code and from the E2E tests of the `android` and `ios` projects.

## Findings

### F1 [WARN] The titles of list rows offer less than 44 px to touch

- Status: fixed
- Standard: Apple HIG — Buttons (44 × 44 pt hit region)
- Observed: the title of a row is the link to the original; its hit area is the box of its text, 19 px high for one line and 41 px for two, at 390 px wide.
- Expected: at least 44 px high, without changing the look of the row.
- Occurrences:
  - `/search`, mobile: result rows, title link
  - `/history`, mobile: rows, title link
  - `/favorites`, mobile: rows, title link
- Source: `app/components/article/ArticleRow.vue`

### F2 [WARN] The Favorite button of list rows is an icon only (bookmark)

- Status: open
- Standard: Nielsen #6 Recognition rather than recall; Material 3 — Icon buttons
- Observed: on the right of each row, the Favorite button shows only the bookmark icon, which is not a universal icon; it has an accessible name and a pressed state (filled icon), but no visible label.
- Expected: a visible label, or a universal icon.
- Occurrences:
  - `/search`, desktop and mobile: result rows, Favorite button
  - `/history`, desktop and mobile: rows, Favorite button
  - `/favorites`, desktop and mobile: rows, Favorite button
- Source: `app/components/article/ArticleRow.vue`

### F3 [WARN] The links of About offer less than 44 px to touch

- Status: fixed
- Standard: Apple HIG — Buttons (44 × 44 pt hit region)
- Observed: the 18 credited sources are links 17 px high, 32 px from one line to the next; the contact e-mail address, alone on its line and outside a sentence, is 17 px high.
- Expected: at least 44 px high for every link outside a sentence.
- Occurrences:
  - `/about`, mobile: Sources section, links of the credited sources; Contact section, e-mail link
- Source: `app/pages/about.vue`

### F4 [WARN] The links of the Sources rows offer less than 44 px to touch

- Status: partial
- Standard: Apple HIG — Buttons (44 × 44 pt hit region)
- Observed: in each row of Sources, the host name is a link 18 px high, inside a row whose rest is the label of the switch; when the preferences hide the source, the note "Hidden by your preferences" below it is a link 17.5 px high, 8 px under the host name.
- Expected: at least 44 px high for each link, without changing the look of the row.
- Occurrences:
  - `/sources`, mobile: each source row, host name link
  - `/sources`, mobile: rows of the sources hidden by the preferences, link of the note
- Source: `app/pages/sources.vue`
- Note: the host name offers 46 px, and 36 px in a row with the note; the note offers 42 px, down to the bottom of the row. The two links are 8 px apart: giving both 44 px without overlapping needs more space between them, a visible change left to the project owner.

### F5 [NITPICK] Links to other sites do not say so

- Status: open
- Standard: Web conventions (external links)
- Observed: these links open another site in a new tab without a ↗ icon or a mention in their text. The primary button "Open article" already carries the outgoing arrow.
- Expected: a ↗ icon or a mention of the new tab.
- Occurrences:
  - `/`, desktop and mobile: Discussion action of the cover
  - `/search`, desktop and mobile: row titles, Discussion of the overflow menu
  - `/history`, desktop and mobile: row titles, Discussion of the overflow menu
  - `/favorites`, desktop and mobile: row titles, Discussion of the overflow menu
  - `/sources`, desktop and mobile: host name of each source
  - `/about`, desktop and mobile: credited sources, link of the publisher
- Source: `app/components/ui/ActionButton.vue`, `app/components/article/ArticleRow.vue`, `app/components/article/OverflowMenu.vue`, `app/pages/sources.vue`, `app/pages/about.vue`
