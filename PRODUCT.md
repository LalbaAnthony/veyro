# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Nuxt 4 as a SPA (`ssr: false`), installable as a PWA (@vite-pwa/nuxt), i18n through @nuxtjs/i18n, strict TypeScript, styling with Tailwind CSS and native CSS as a complement. Choices fixed in [docs/architecture.md](docs/architecture.md#stack). No component library has been chosen yet.

## Users

The author of Veyro and a few people from the same trade (developers, ops) who know the URL. Veyro is neither promoted nor indexed.

Main situation: on a phone, during idle moments (commute, break, queue), in short and often interrupted sessions. Desktop Chromium is supported, as a secondary use.

Job: keep up with tech news (dev, security, AI, open source, infra, tech news), in French and English, without spending time sorting.

## Product Purpose

Veyro aggregates on the server the articles of 18 public tech sources (RSS, Atom, API) and presents them in a vertical feed, one article at a time, without an account. The user scrolls, opens on the original site whatever interests them, and leaves without having sorted anything or left a trace. The full behavior is defined in [docs/specifications.md](docs/specifications.md).

## Positioning

Two confirmed reasons to exist:

- Zero sorting. One article at a time, full screen: the read-or-skip decision takes a glance. No list to sort, no unread counter, no folders. An article displayed for 2 seconds is seen and never comes back (FEED-07, FEED-08).
- Zero account, zero tracking. All user data stays in the browser, the server keeps nothing, no third-party resource is loaded (P-01, P-02, NFR-03). Privacy is part of the proposition, not a technical detail.

The finite feed (the "you've seen it all" screen), the source selection and its popularity thresholds are real features but not the reason to exist: they must not take precedence over the two points above.

## Operating Context

- Access: PWA installed on the home screen (Android, iOS/iPadOS) or a browser tab. No marketing or landing page: people land directly on the feed through the shared URL.
- Reading: Veyro only shows the title, source, date and plain-text excerpt (500 characters at most, sometimes absent). The article is read on the original site, opened in a new tab or the system browser (ART-06).
- Gestures: vertical swipe on touch; mouse wheel, trackpad, arrow keys and Page Up/Down on desktop, one article per gesture (FEED-09, FEED-10).
- Interruptions: returning to the foreground or switching pages keeps the session and the position in the feed (FEED-01, NAV-02).
- Offline: a reserve of 200 unseen articles readable without network; history, favorites, sources and preferences complete (PWA-02).
- Across devices: only the JSON export/import of favorites transfers data (FAV-04, FAV-05).

## Capabilities and Constraints

- Pages: Feed (`/`, default page), Search, History, Favorites, Sources, Preferences, About (spec section 6). On every screen, an article offers: open the original, open the discussion when there is one, favorite, share (ART-05).
- Text-only feed: no article image, no HTML from a source, no full content (ART-01, section 1.3).
- No third-party resources: fonts, icons and scripts are served by Veyro (NFR-03). The CSP enforces `font-src 'self'` and `img-src 'self' data:`.
- Bilingual: the whole interface exists in French and English (I18N-01). Articles stay in their own language, so a single feed mixes FR and EN. Theme names are translated, source names are not (I18N-02).
- Feed states to design: end of feed, offline, no visible source, server error, rate limiting (FEED-12 to FEED-16, NFR-01).
- No solicitation: no push notifications, no update prompt (PWA-03), a discreet installation prompt (PWA-04). No account, no usage analytics, no advertising.
- Tested platforms: Android Chrome, iOS/iPadOS Safari (browser and installed app), desktop Chromium. Firefox and Safari on macOS are not tested (PLAT-01, PLAT-02).
- Terminology: the spec glossary, section 2 (source, article, theme, feed session, seen, reserve).
- Navigation layout: decided during the design phase (NAV-01), recorded in the feed surface brief.

## Brand Commitments

- Name: Veyro, final.
- Logo: `app/assets/logo.svg`, final, used as is. A near-black square bearing four concentric arcs, from violet to green through blue and turquoise. The leftover editor attributes of its `<svg>` element (an inline `transform` style at 66 %, `cursor: move`, `class`, `id`) were removed during integration (lot 7); the paths and colors did not change.
- Voice: the French interface addresses the user with the informal « tu » (« tu as tout vu », « masquée par tes préférences »). No other tone trait is fixed.

## Evidence on Hand

- Functional specifications with requirement identifiers: `docs/specifications.md`. Design and operations: `docs/architecture.md`, `docs/development.md`, `docs/deployment.md`.
- Logo: `app/assets/logo.svg`.
- The real catalog of 18 sources (spec section 4): names, URLs, access type, languages, themes. It is the content of the Sources page and of the credits on the About page.
- Fake articles for development: `@faker-js/faker` seed (`npm run db:seed`).
- Missing, not to be invented: the publisher's identity, means of contact and the host's details required by the About page (ABOUT-01). No interface code, no mockup, no screenshot. No testimonial or usage figure, and Veyro does not need any.

## Product Principles

- One decision per screen. Each article must be judged at a glance; anything that slows down the read-or-skip choice is a cost.
- Thumb first. Designed for one hand, a phone and an interrupted session; desktop follows without being a degraded mode.
- Veyro sorts, the original is read elsewhere. Opening the article on its own site is success, not an exit; Veyro does not try to hold on to the user.
- Privacy is a promise kept down to appearances: nothing that looks like a sign-in, a third-party widget or an unnecessary request for information.
- No solicitation. Veyro never asks for attention: no notification, no prompt, no badge.

## Accessibility & Inclusion

Target: WCAG 2.2 level AA, checked at every audit. Points specific to Veyro:

- Swipe and mouse wheel have a single-pointer alternative with no dragging gesture, and the whole feed can be browsed with the keyboard (2.5.1, 2.5.7, FEED-10).
- The feed mixes FR and EN: each article carries its source's language for screen readers (3.1.2).
- Touch targets of at least 24 × 24 px (2.5.8), visible focus never hidden by a fixed element (2.4.7, 2.4.11).
- Transitions between articles respect `prefers-reduced-motion`.
