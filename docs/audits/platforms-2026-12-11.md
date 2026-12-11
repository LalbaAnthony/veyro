# Platform pass — 2026-12-11

Manual pass of PLAT-01 on real devices, against production (https://veyro.dev-it.app) once lot 16 is deployed. The E2E tests already run every scenario on emulated Android Chrome, iPhone Safari (WebKit) and desktop Chrome; this pass covers what emulation cannot: real touch, the installed app, the browsers' own chrome, screen readers, and previous versions.

Status: to do. Fill in the version tested, then one result per cell: `ok`, `fail` (with a line under Defects), or `n/a`.

## Platforms

| ID | Platform | Mode | Version tested |
| --- | --- | --- | --- |
| P1 | Android, Chrome, current | browser | |
| P2 | Android, Chrome, previous | browser | |
| P3 | Android, Chrome, current | installed app | |
| P4 | iOS, Safari, current | browser | |
| P5 | iOS, Safari, previous | browser | |
| P6 | iOS, Safari, current | installed app (Add to Home Screen) | |
| P7 | iPadOS, Safari, current | browser, portrait and landscape | |
| P8 | iPadOS, Safari, current | installed app | |
| P9 | Windows or macOS, Chrome, current and previous | browser | |
| P10 | Windows, Edge, current and previous | browser | |

## Scenarios

| # | Scenario | Requirements | P1 | P2 | P3 | P4 | P5 | P6 | P7 | P8 | P9 | P10 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| S1 | Cold start: the first cover shows; the page never scrolls as a whole, the browser's pull-to-refresh stays off in the feed | FEED-01, FEED-09 | | | | | | | | | | |
| S2 | Swipe up and down moves exactly one cover; Previous and Next do the same | FEED-09 | | | | | | | | | n/a | n/a |
| S3 | Wheel, trackpad, arrow and Page keys move exactly one cover | FEED-10 | n/a | n/a | n/a | n/a | n/a | n/a | | | | |
| S4 | A cover stays 2 s and appears in History; Open article opens a new tab (the system browser in the installed app) and marks it seen | FEED-08, ART-06 | | | | | | | | | | |
| S5 | Favorite on the cover and in a row; Share opens the native share sheet, or copies the link | ART-07, ART-08 | | | | | | | | | | |
| S6 | Phone in landscape: the compact cover keeps title, date and actions apart | PLAT-01, WCAG 1.4.10 | | | | | | | | | n/a | n/a |
| S7 | Desktop zoomed to 200 %: same check on the cover, every page usable | WCAG 1.4.4 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | | |
| S8 | Search with filters; the keyboard hides on submit; the field does not zoom on iOS | SEARCH-01, SEARCH-04 | | | | | | | | | | |
| S9 | Offline: the reserve stays readable, Search says it needs the network, the feed resumes when the network returns | FEED-02, FEED-13, SEARCH-08, PWA-02 | | | | | | | | | | |
| S10 | Favorites export then import, on the platform's own file picker | FAV-04, FAV-05 | | | | | | | | | | |
| S11 | Sources and Preferences: a switch, a hidden source, an excluded keyword, the interface language | SRCP-01, SRCP-03, PREF-01, PREF-05, PREF-08 | | | | | | | | | | |
| S12 | Installation: the Install button where the browser offers it, the banner of Safari outside the installed app | PWA-04 | | | n/a | | | n/a | | n/a | | |
| S13 | Safe areas: nothing under the notch, the home indicator or the browser bars, in portrait and landscape | PLAT-01 | | | | | | | | | n/a | n/a |
| S14 | Screen reader (TalkBack, VoiceOver, Narrator or NVDA): page titles, the cover read in the language of its source, the buttons named, the notices announced | WCAG 2.4.2, 3.1.2, 4.1.3 | | n/a | n/a | | n/a | n/a | | n/a | | |
| S15 | Reduced motion set in the system: the feed moves without animation | PRODUCT.md | | | | | | | | | | |
| S16 | Dark mode of the system: covers dimmed, bands unchanged | DESIGN.md | | | | | | | | | | |

## Defects

None recorded yet.
