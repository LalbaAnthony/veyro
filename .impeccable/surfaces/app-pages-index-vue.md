# Surface: feed (`/`)

## Scope and mode

Operate mode. The feed screen (`app/pages/index.vue`) with all its states, and the app-wide navigation it introduces first (NAV-01). Code has not started yet: the build scope (Nuxt skeleton, fake data or the full feed) is still to be decided before the first line.

## Job

A developer or ops person, phone in hand, in an idle moment that can be interrupted, judges an article at a glance, then opens it or moves on. The primary action is "Open article" (the original). Favorite, Share and Discussion (when there is one) are secondary, at the same level. No counter, no "seen" mark, no progress indication.

## Decisions confirmed by the user (2026-12-10)

- Discussion: secondary, at the level of Favorite and Share, never on par with the original.
- Progress: nothing, neither a counter nor a hint.
- To avoid: the terminal or hacker costume, news-site urgency, a social-network icon column.
- Navigation: on mobile, a standard tab bar (Feed, Search, Favorites, History, More, the last one leading to Sources, Preferences and About). On desktop, a sidebar navigation with the seven pages.
- Light or dark: follows `prefers-color-scheme`, with no setting in Preferences.
- Offline: no indicator while reading the reserve; only the FEED-13 offline state shows, once the reserve is exhausted.

## Content ranges

Title from 20 to 150 characters (Hacker News caps at 80), original case kept. Excerpt from 0 to 500 characters. Source name up to 21 characters ("Le Monde Informatique"). One or two themes per source. A feed mixing FR and EN. Dates from a few minutes to 90 days old.

## States

Every state cover takes a neutral band and the message takes the place of the title: loading, "you've seen it all" with Refresh (FEED-12), offline with automatic resume (FEED-13), no visible source with links to Sources and Preferences (FEED-14), error with Retry (FEED-16). Non-blocking notices: rate limiting with the delay (NFR-01), iOS installation banner on first launch (PWA-04), copy confirmation and a selectable field as the share fallback (ART-08). Favorite: a visible pressed state.

## Direction contract

THESIS: Every article is set in the same pocket paperback cover template, each piece of information always landing in the same place, so the eye judges without searching. Refuses the social network's full-screen feed with an overlaid icon column, and the RSS reader's dense list.

OWN-WORLD: A cold-white cover (never cream) laid on the logo's near-black (`#0B0A10`), which also carries the navigation bar. A series band as a strong flat field, one color per theme: dev in blue (`#5693CE`), AI in violet (`#715EE6`), infra in turquoise (`#40BFB9`), open source in green (`#2AEBA5`), security in vermilion, tech news in ochre; the band text color is chosen per band to hold AA contrast (values in DESIGN.md). A single typeface, self-hosted Archivo, two weights; spaced capitals reserved for the band; titles in their original case. A single rule separates the title from the date. Standard buttons, no ornament, no paper texture. In dark mode the cover is dimmed and the bands keep their color.

STORY: The visitor reads the band (theme and source) and the title in a second, decides, then opens the original or moves to the next cover. They believe nothing was sorted for them nor kept about them. They leave as soon as they have opened what was worth it.

FIRST VIEWPORT: Mobile, 390 × 844: a cover takes all the space between the top safe area and the tab bar, with a thin near-black margin around it. From top to bottom: a band at 22 % of the cover (96 to 184 px), carrying the theme (translated, in capitals) and the source (untranslated, in its original case), as two flat fields side by side for a source with two themes; the title, large, at a fixed position; a rule, then the date; the excerpt cut cleanly to the available space, with no inner scrolling; in the footer, in the thumb zone, a row with Favorite, Share, Discussion (last, so its absence shifts nothing) and the Previous and Next buttons, then "Open article" below it as the full-width primary button. Desktop: sidebar navigation on the left, a paperback-format cover centered on the dark background, Previous and Next beside it.

FORM: The pocket paperback series, candidate 6 of 7 on the second roll's list. seed:324cfd31dd2ecc1f. Signature: the series template, no cover departs from the grid and only the band color changes from one article to the next; in lists (Search, History, Favorites), the band becomes a colored cartouche per theme at the start of the row, never a side bar. Transitions: native scrolling with snapping, as in `docs/architecture.md`, with no added animation.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
