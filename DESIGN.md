---
name: Veyro
description: Tech news in a vertical feed, one article at a time, no account.
colors:
  shell: "#0B0A10"
  shell-raised: "#1A1922"
  shell-line: "#3A3845"
  shell-ink: "#F5F6FA"
  shell-ink-muted: "#A9A7B6"
  cover: "#F5F6FA"
  cover-dark: "#26252F"
  ink: "#0B0A10"
  ink-muted: "#4D4A5A"
  ink-dark: "#ECEBF2"
  ink-muted-dark: "#A9A7B6"
  band-neutral: "#D6D5DE"
  band-neutral-dark: "#3A3845"
  danger: "#B3321C"
  danger-dark: "#FF8A73"
  theme-dev: "#5693CE"
  theme-ai: "#715EE6"
  theme-infra: "#40BFB9"
  theme-oss: "#2AEBA5"
  theme-security: "#E2492D"
  theme-news: "#E8A93A"
  on-theme-ai: "#FFFFFF"
typography:
  cover-title:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "clamp(20px, min(max(25px, 7vw), 6dvh), 36px)"
    fontWeight: 600
    lineHeight: 1.12
    letterSpacing: "-0.015em"
  band-source:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "clamp(20px, 5.8vw, 24px)"
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: "-0.005em"
  band-label:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "0.08em"
  list-title:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 600
    lineHeight: 1.32
  body:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.5
  meta:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.3
  small:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.35
  button:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "0.005em"
  action-label:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "0.01em"
  nav-label:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "11.5px"
    fontWeight: 600
    lineHeight: 1
  cartouche:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "11.5px"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "0.08em"
rounded:
  none: "0"
  sm: "2px"
spacing:
  2xs: "4px"
  xs: "6px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "20px"
  2xl: "24px"
  3xl: "32px"
components:
  cover:
    backgroundColor: "{colors.cover}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "22px 20px 8px"
  cover-dark:
    backgroundColor: "{colors.cover-dark}"
    textColor: "{colors.ink-dark}"
    rounded: "{rounded.none}"
  band-dev:
    backgroundColor: "{colors.theme-dev}"
    textColor: "{colors.ink}"
    padding: "14px 20px 16px"
  band-ai:
    backgroundColor: "{colors.theme-ai}"
    textColor: "{colors.on-theme-ai}"
    padding: "14px 20px 16px"
  band-infra:
    backgroundColor: "{colors.theme-infra}"
    textColor: "{colors.ink}"
    padding: "14px 20px 16px"
  band-oss:
    backgroundColor: "{colors.theme-oss}"
    textColor: "{colors.ink}"
    padding: "14px 20px 16px"
  band-security:
    backgroundColor: "{colors.theme-security}"
    textColor: "{colors.ink}"
    padding: "14px 20px 16px"
  band-news:
    backgroundColor: "{colors.theme-news}"
    textColor: "{colors.ink}"
    padding: "14px 20px 16px"
  band-neutral:
    backgroundColor: "{colors.band-neutral}"
    textColor: "{colors.ink}"
    padding: "14px 20px 16px"
  band-neutral-dark:
    backgroundColor: "{colors.band-neutral-dark}"
    textColor: "{colors.ink-dark}"
    padding: "14px 20px 16px"
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.cover}"
    typography: "{typography.button}"
    rounded: "{rounded.sm}"
    padding: "0 20px"
    height: "52px"
  button-primary-hover:
    backgroundColor: "{colors.cover-dark}"
  button-primary-dark:
    backgroundColor: "{colors.ink-dark}"
    textColor: "{colors.shell}"
    typography: "{typography.button}"
    rounded: "{rounded.sm}"
    padding: "0 20px"
    height: "52px"
  button-primary-dark-hover:
    backgroundColor: "{colors.cover}"
  button-action:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.action-label}"
    rounded: "{rounded.sm}"
    width: "72px"
    height: "54px"
  button-action-dark:
    backgroundColor: "transparent"
    textColor: "{colors.ink-dark}"
    typography: "{typography.action-label}"
    rounded: "{rounded.sm}"
    width: "72px"
    height: "54px"
  button-step:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    width: "48px"
    height: "54px"
  button-step-shell:
    backgroundColor: "transparent"
    textColor: "{colors.shell-ink}"
    rounded: "{rounded.sm}"
    size: "48px"
  tab-bar:
    backgroundColor: "{colors.shell}"
    textColor: "{colors.shell-ink-muted}"
    typography: "{typography.nav-label}"
    height: "60px"
  tab-active:
    textColor: "{colors.shell-ink}"
  rail-link:
    backgroundColor: "transparent"
    textColor: "{colors.shell-ink-muted}"
    rounded: "{rounded.sm}"
    padding: "0 12px"
    height: "44px"
  rail-link-active:
    backgroundColor: "{colors.shell-raised}"
    textColor: "{colors.shell-ink}"
  cartouche:
    typography: "{typography.cartouche}"
    rounded: "{rounded.none}"
    padding: "0 7px"
    height: "22px"
  list-row:
    backgroundColor: "{colors.cover}"
    textColor: "{colors.ink}"
    padding: "14px 8px 14px 16px"
  button-row:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    size: "48px"
  overflow-menu:
    backgroundColor: "{colors.cover}"
    textColor: "{colors.ink}"
    typography: "{typography.meta}"
    rounded: "{rounded.sm}"
    padding: "4px 0"
  notice:
    backgroundColor: "{colors.shell-raised}"
    textColor: "{colors.shell-ink}"
    typography: "{typography.meta}"
    rounded: "{rounded.sm}"
    padding: "12px 14px"
  notice-close:
    backgroundColor: "transparent"
    textColor: "{colors.shell-ink}"
    rounded: "{rounded.sm}"
    padding: "0 12px"
    height: "44px"
  input-link:
    backgroundColor: "{colors.shell}"
    textColor: "{colors.shell-ink}"
    typography: "{typography.meta}"
    rounded: "{rounded.sm}"
    padding: "0 12px"
    height: "44px"
  more-sheet:
    backgroundColor: "{colors.shell}"
    textColor: "{colors.shell-ink}"
    rounded: "{rounded.sm}"
    padding: "8px 12px 12px"
  input-search:
    backgroundColor: "{colors.shell-raised}"
    textColor: "{colors.shell-ink}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    padding: "0 44px"
    height: "44px"
  button-outline:
    backgroundColor: "transparent"
    textColor: "{colors.shell-ink}"
    typography: "{typography.meta}"
    rounded: "{rounded.sm}"
    padding: "0 12px"
    height: "44px"
  filters-sheet:
    backgroundColor: "{colors.shell}"
    textColor: "{colors.shell-ink}"
    rounded: "{rounded.sm}"
    width: "480px"
  confirm-dialog:
    backgroundColor: "{colors.shell}"
    textColor: "{colors.shell-ink}"
    rounded: "{rounded.sm}"
    padding: "24px"
    width: "400px"
  button-danger:
    backgroundColor: "{colors.danger-dark}"
    textColor: "{colors.shell}"
    typography: "{typography.meta}"
    rounded: "{rounded.sm}"
    padding: "0 16px"
    height: "44px"
  settings-row:
    backgroundColor: "{colors.cover}"
    textColor: "{colors.ink}"
    padding: "14px 16px"
    height: "56px"
  switch:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.cover}"
    rounded: "{rounded.sm}"
    width: "44px"
    height: "24px"
  segmented-choice:
    backgroundColor: "transparent"
    textColor: "{colors.ink-muted}"
    typography: "{typography.meta}"
    rounded: "{rounded.sm}"
    height: "44px"
  segmented-choice-selected:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.cover}"
  input-keyword:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    padding: "0 12px"
    height: "44px"
  button-outline-cover:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.meta}"
    rounded: "{rounded.sm}"
    padding: "0 16px"
    height: "44px"
  popularity-gauge:
    backgroundColor: "{colors.band-neutral}"
    textColor: "{colors.ink-muted}"
    rounded: "{rounded.none}"
    width: "13px"
    height: "11px"
---

# Design System: Veyro

## Overview

**Creative North Star: "The pocket paperback series"**

Every article is set in the same cover template, like the volumes of a pocket paperback series: a flat band of strong color at the top, the title at a fixed position, a rule, the date, the excerpt. From one article to the next only the band color changes, so the eye knows where each piece of information sits before reading anything. The cold-white cover rests on the logo's near-black, which also carries all of the navigation.

The system serves an Operate screen: judge an article at a glance, then open it or move on. The paperback world lends four things and only these: type (a single typeface, capitals reserved for labels), palette (six theme fields on a neutral ground), density (one cover per screen, plenty of air) and one signature move (the fixed template). Layout, navigation and controls stay the mobile web standards: tab bar, sidebar navigation, buttons.

Rejections confirmed by the user: the terminal or hacker costume (black background with a monospace font, phosphor green, blinking prompt), news-site urgency, the overlaid icon column of social networks.

**Key Characteristics:**

- A single cover template, never varied: articles and state covers share it.
- Six theme fields, the only vivid color in the system.
- Cold-white cover on near-black; a dimmed cover in dark mode, bands unchanged.
- One typeface, Archivo, two weights (400 and 600), self-hosted.
- Sharp corners, no shadow on covers, no texture.

## Colors

A "full palette" of six named roles, confined to the bands, on a cold neutral base with two poles: the logo's near-black and the covers' cold white.

### Primary

- **Dev blue** (#5693CE): band and cartouche for the dev theme. Taken from the logo.
- **AI violet** (#715EE6): band and cartouche for the AI theme, the only field that carries white text. Taken from the logo; also the text selection background.
- **Infra turquoise** (#40BFB9): band and cartouche for the infra theme. Taken from the logo.
- **Open source green** (#2AEBA5): band and cartouche for the open source theme. Taken from the logo.
- **Security vermilion** (#E2492D): band and cartouche for the security theme.
- **Tech news ochre** (#E8A93A): band and cartouche for the tech news theme.

### Neutral

- **Logo near-black** (#0B0A10): app background around the covers and the lists, tab bar, sidebar navigation, More sheet, Search filters sheet, confirmation dialog, the link field of the share fallback, and the backdrop of the sheets and of the dialog at 60 %; ink of light covers and of the primary button, text of the selected language and check of the checked boxes in the filters sheet, text of the destructive button; on the light cover, the fill of a switch turned on and of the selected interface language.
- **Raised near-black** (#1A1922): current item of the sidebar navigation and of the More sheet, hover of the sheets' Close button and of the options of the filters sheet, background of non-blocking notices, fill of the search field.
- **Line on dark** (#3A3845): outline of the buttons placed on the dark background (Previous and Next beside the desktop cover, Close of a notice, Filters and Reset of Search, the header buttons of History and Favorites, Cancel of the confirmation dialog), border of the link field and of the search field, outline of the language choices at rest and of the confirmation dialog, separator of the sidebar, top edge of the sheets and the rule above the footer of the filters sheet; neutral band in dark mode.
- **Cold white** (#F5F6FA): cover, list rows and the panels of Sources and Preferences in light mode, text on the dark background, hover of the primary button in dark mode and on the dark background, the selected language and the checked boxes of the filters sheet; on the light cover, the knob of a switch turned on and the label of the selected interface language.
- **Dimmed cover** (#26252F): cover, list rows and the panels of Sources and Preferences in dark mode, hover of the primary button in light mode; on the dimmed cover, the knob of a switch turned on and the label of the selected interface language.
- **Secondary ink** (#4D4A5A in light mode, #A9A7B6 in dark mode and on the dark background): date, excerpt, the filled bars of the popularity gauge, inactive tabs and navigation items, the More heading; on the dark background, the hover outline of outlined buttons, the icon and placeholder of the search field, the help of Search, the headings and the language codes of the filters sheet, the border of its boxes, the message of the confirmation dialog, the introduction of Sources, the section headings of Preferences, the description of About and the underline of its links; on the cover, the outline and knob of a switch turned off, the outline and label of the interface languages at rest, the border of the keyword field, the outline of the outlined buttons of the cover, the help and the counter of the excluded keywords, the language code and access type of a source, the installation text.
- **Light ink** (#ECEBF2): text and primary button on the dimmed cover, and there the fill of a switch turned on and of the selected interface language; the primary button on the dark background (Show results, Retry of Search).
- **Neutral band** (#D6D5DE in light mode, #3A3845 in dark mode): the empty band of the state covers (loading, end, offline, no source, error, rate limit), and the empty bars of the popularity gauge.
- **Error red** (#B3321C in light mode, #FF8A73 in dark mode): error text and confirmation of destructive actions. Never as a field. On the cover, the message of a refused keyword and the border of its field take #B3321C in light mode and #FF8A73 in dark mode. The destructive button of the confirmation dialog takes the light red #FF8A73 in both modes, since the dialog sits on the near-black.

### Named Rules

**The Band-Only Rule.** The six theme colors appear only in cover bands, cartouches (list rows, the themes of each source in Sources, and the theme choices of the Search filters sheet and of Preferences, labelled by their cartouche). Never as text, button, icon or page background.

**The Ink-on-Band Rule.** Band text is near-black, except on AI violet, which takes white. Measured contrast: dev 6.07, AI 4.72, infra 8.80, open source 12.70, security 4.91, tech news 9.55. A new theme color only comes in with its ratio checked at 4.5 or more.

**The Cold Cover Rule.** The light cover is a cold white, never cream, paper or ivory.

## Typography

**Display Font:** Archivo (with system-ui, sans-serif)

**Body Font:** Archivo (with system-ui, sans-serif)

**Character:** A working grotesque, crisp and slightly narrow, that holds long titles on a phone and stays legible at small sizes. Self-hosted variable file, Latin and Latin Extended subsets, `font-display: swap`, used at 400 and 600 only. Figures stay proportional, the face's default.

### Hierarchy

- **Cover title** (600, 7 % of the screen width clamped between 25 and 36 px, line height 1.12, tracking −0.015 em): the article title, always at the same position, balanced across its lines, long words broken rather than overflowing. 36 px on desktop. A 150-character title fits in 6 lines on a 375 × 667 screen. On a short screen (a phone in landscape, a desktop zoomed to 200 %), it takes at most 6 % of the screen height, down to 20 px; a title that still does not fit above the date is cut at its last full line with an ellipsis, and keeps at least one line. On a state cover, the message takes this style and this slot. The title of the History, Favorites, Sources, Preferences and About pages takes it too, in cold white on the near-black.
- **Band source** (600, clamp 20 to 24 px, line height 1.15): the source name, at the bottom left of the first field, in its original case.
- **Band label** (600, 13 px, tracking 0.08 em, capitals): the theme name, at the top left of each field. English: Dev, Security, AI, Open source, Infra, Tech news. French: Dev, Sécurité, IA, Open source, Infra, Actu tech.
- **Body** (400, 16 px, line height 1.5, 68 characters per line at most): the excerpt, in secondary ink; the text of About, in cold white.
- **Meta** (400, 15 px, line height 1.3): the date, under the rule, in secondary ink, followed by the popularity gauge; the text of notices and of the link field. At 600: the items of the sidebar navigation and of the More sheet, the More heading, the Close button of notices, the section headings of Preferences, the interface languages and the article languages.
- **List title** (600, 17 px, line height 1.32): the title in Search, History and Favorites rows; the heading of the confirmation dialog; the source name in Sources; the Veyro name and the section headings of About.
- **Small** (400, 13 px, line height 1.35): source and date in list rows; the language code of the sources in the filters sheet; the language code, access type and host of a source in Sources, and its hidden note at 600; the message and the counter of the excluded keywords.
- **Button** (600, 17 px): the primary button, and the Veyro name in the sidebar. Action labels (600, 12 px) under the icons. Tab labels (600, 11.5 px).
- **Cartouche** (600, 11.5 px, tracking 0.08 em, capitals): the theme in list rows and in the filters sheet.

The search field takes the body size, 16 px, so that iOS does not zoom on it. The excerpt of a Search row, the help of Search and its messages take the meta size; the labels of the filters sheet too, its headings and the language choices at 600; the empty and failure messages of History and Favorites, and the message of the confirmation dialog. The keyword field takes the body size too; the introduction of Sources, the messages at the top of Sources and Preferences, the help of the excluded keywords, the keywords listed, the installation text and the description of About take the meta size.

Article dates are relative under 7 days, in the short style of the interface language (il y a 5 h, 3 days ago; never 0 min), then the day and the short month (28 nov., Nov 28), plus the year when it is not the current one, in the browser's time zone.

### Named Rules

**The Original Case Rule.** Titles and source names keep their original case: in capitals, `eBPF`, `iOS` or `useEffect` become wrong. Capitals are reserved for the theme labels of bands and cartouches.

**The No-Eyebrow Rule.** No small-capitals label above a heading outside the band. The band is a structural field, not a decorative tag.

**The French Spacing Rule.** In the French locale, a narrow no-break space before « ; ! ? », a no-break space before « : », inside « » quotes and between a number and its unit (il y a 3 h, 40 s, 52 min, Copie ce lien :).

## Layout

One cover per screen. Below 600 px, the cover fills the space between the top safe area and the tab bar, with an 8 px near-black margin. The template, from top to bottom: band (22 % of the cover height, clamped between 96 and 184 px), title 22 px below the band, a 1 px ink rule 16 px below the title, the date 12 px below the rule, followed on its line by the popularity gauge when the article has one, the excerpt 12 px below the date, then the action footer in the thumb zone. Inner margins of 20 px.

The band has one field per theme of the source: a single full-width field, or two side by side in a 2 : 1 ratio. The source sits in the first one. Each field has 14 px of padding at the top, 20 px on the sides and 16 px at the bottom, the label at its top and the source at its bottom.

The excerpt takes the remaining space and is cut at the last full line it can hold, recomputed whenever the cover changes size, with an ellipsis. Never any scrolling inside a cover. If not a single line is left, the excerpt disappears. Without an excerpt, the space stays empty and nothing moves.

Action footer, 12 px below the content and 8 px above the cover's bottom edge: a row with Favorite, Share, Discussion (last, absent when the source has none) and, below 1024 px, Previous and Next on the right, then 4 px below it the full-width 52 px primary button "Open article". The row reaches 16 px into the inner margins, so its buttons sit 4 px from the cover's edges. The slot of the primary button stays 52 px high on a cover without a primary action, so the footer keeps its height and the row never moves. When three actions and Previous and Next do not fit the row (320 px screens), the action buttons narrow below 72 px rather than leaving the cover.

Compact cover, below 500 px of screen height (a phone in landscape, a desktop zoomed to 200 %): the same template, tightened so that the title keeps at least one line above the date and the actions. Band 60 px high, its fields with 8 px of padding above and below and 4 px between the label and the source, the source on one line in the list title style, cut with an ellipsis; title 10 px below the band, the rule 10 px below the title, the date 8 px below the rule; footer 8 px below the content, the action row, its action and step buttons 44 px high, then the primary button and its slot right below it, 44 px high. The excerpt usually has no line left there and disappears.

Breakpoints: compact below 600 px (tab bar, full-screen cover); medium from 600 to 1023 px (tab bar, 11 : 18 paperback-format cover centered, 24 px near-black margins); expanded from 1024 px (240 px sidebar navigation, 11 : 18 cover centered in the remaining width on the full height, 32 px above and below it, never wider than that width minus 160 px; Previous and Next stacked outside the cover, 16 px to its right, 8 px apart, aligned with its bottom edge). The top margin always adds the top safe area, the tab bar the bottom one.

Non-blocking notices sit in the layout flow below the covers and above the tab bar, 8 px apart, with the side margins of the cover (8 px compact, 24 px medium) and 8 px below them. The covers shrink to make room for them and are never covered. From 1024 px the notices are centered, at most 576 px wide (xl), 32 px above the bottom edge.

List pages (Search, History, Favorites): a header on the near-black, then the rows in a single column, 8 px from the screen edges below 600 px, 24 px from 600 px, centered and at most 720 px wide from 1024 px, where it takes the full height of the screen, 32 px below its top. The rows scroll in their own area between the header and the notices, which sit as in the feed. In Search the header holds the search field and the Filters button, 8 px apart, aligned with the column. Before the first query, the help of Search sits in the column, 12 px in from its edges, at most 68 characters wide; the messages of the results take the same place. In History and Favorites the header holds the visible page title, 12 px in from the column edges, and the outlined buttons of the page, 8 px apart (History: Clear all; Favorites: Export, Import, Clear all): below 600 px they wrap under the title, 12 px below it; from 600 px they sit on the right of the title, on its line. The header starts 16 px below the top safe area below 600 px, 24 px from 600 px, 32 px from 1024 px, and leaves 16 px above the rows. Every entry is shown at once, without paging. The empty and failure messages take the place of the help of Search, in cold white.

Settings pages (Sources, Preferences): the header of History and Favorites with the page title alone, then the column of the list pages, scrolling under the header. Nothing to save: every change applies at once, and the pages work offline. At the top of the column, the messages of the page (storage refused, no visible source) in cold white, then in Sources its introduction in secondary ink, all in the meta style, 12 px in from the column edges, at most 68 characters wide, 12 px apart; in Preferences they leave 24 px above the first section. The settings sit in cover panels (cold white, dimmed cover in dark mode) across the column, their rows separated by the rule of the list rows: one panel of 19 rows in Sources; in Preferences one panel per section, the sections 24 px apart, each under a heading in the meta style at 600 and secondary ink, 12 px in from the column edges and 8 px above its panel. Panels that hold a control rather than rows (the interface language, the keyword form, the installation) take 16 px of padding.

About: the same header and column, on the near-black, the text 12 px in from the column edges and at most 68 characters wide. The 56 px logo, and 16 px to its right the Veyro name in the list title style above the description in the meta style and secondary ink. Then the sections, Publisher, Contact, Publication director, Host, Privacy, Sources: each a heading in the list title style 32 px below the previous section, its text 8 px below in the body style. Links are underlined in secondary ink, in cold white on hover; the contact e-mail, alone on its line, has a touch area reaching 14 px above and below its text. The credited sources are links to their sites, one per 44 px row (the touch target), in two columns 24 px apart from 600 px.

Rhythm: 4 px base (4, 8, 12, 16, 20, 24, 32), with the template's own offsets of 14 and 22 px. List rows have 14 px of padding above and below, 16 px on the left and 8 px on the right of their 48 px buttons, and are separated by a rule at 14 % of the ink.

### Named Rules

**The Fixed Template Rule.** No cover departs from the template: the title always starts at the same place and no information moves with the length of the content. The excerpt gets cut, and on a short screen the title too: they never push anything, and the footer keeps its height whatever the cover holds.

## Elevation & Depth

A flat system. Depth comes from the contrast between the cover and the near-black background, never from a shadow. Non-blocking notices stand out through the raised near-black. Only overlaid panels carry a shadow: the More sheet, the Search filters sheet and the confirmation dialog, which also dim the page behind them with the near-black at 60 %, and the overflow menu of list rows.

### Shadow Vocabulary

- **Overlaid panel** (`box-shadow: 0 12px 32px rgba(11, 10, 16, 0.45)`): the More sheet, the filters sheet, the confirmation dialog, the overflow menu above the content.

### Named Rules

**The Flat Cover Rule.** No shadow, gradient or texture on covers, bands and cartouches.

## Shapes

Sharp corners for everything that belongs to print: cover, band, cartouche (0). A slight softness for everything that gets touched: buttons, navigation items, notices, fields, menus, switches, the top corners of the More sheet (2 px); the knob of a switch (1 px). No pill-shaped element. A single 1 px rule, between the title and the date. Icons are line icons from the bundled Lucide set, 1.75 px stroke on a 24 grid, rounded caps and joins, displayed at 22 px, always next to a label or carrying an accessible name. The Feed icon is a cover with its band, drawn for Veyro with the same stroke.

## Components

### Buttons

- **Shape:** almost sharp corners (2 px).
- **Primary:** "Open article" and state actions (Refresh, Retry), ink background and cold-white text in light mode, light-ink background and near-black text in dark mode. 52 px high, full width, 20 px side padding, the icon 10 px after the label (arrow out for the original, a circular arrow for Refresh and Retry). One per screen at most; 44 px high on the compact cover. On hover the fill turns to the dimmed cover in light mode, to cold white in dark mode. A link to the original opens in a new tab. On the dark background (Show results of the filters sheet, Retry of Search), it takes the dark-mode colors whatever the mode: light ink, near-black text, cold white on hover.
- **Outlined:** Filters and Reset of Search, Close of a notice, Clear all of History, Export, Import and Clear all of Favorites (each with its icon: trash, download, upload), Cancel of the confirmation dialog. 44 px high, 12 px side padding (16 px in the dialog), 1 px line-on-dark outline, label in the meta style at 600 in cold white, an optional icon 8 px before it; the outline turns to secondary ink on hover. Filters carries the number of filters chosen: Filters (2). Clear all and Export are disabled while their list is empty; Import stays enabled. On the cover (Add of the excluded keywords, Install of Preferences), the outline and the hover take the cover's own colors: 44 px high, 16 px side padding, 1 px secondary-ink outline that turns to ink on hover, label in the meta style at 600 in ink; Install carries the download icon 8 px before its label. Add is disabled while the field is empty or the list full.
- **Destructive:** the confirming button of the confirmation dialog, Clear all. The light error red as its fill in both modes, near-black label in the meta style at 600, 44 px high, 16 px side padding; on hover the fill drops to 85 %.
- **Row:** Favorite and More actions of a list row, Close of the filters sheet, and Remove (✕) of an excluded keyword. Icon only with an accessible name, 48 × 48 px, no background at rest, the hover of the action buttons.
- **Action:** Favorite, Share, Discussion, and the Sources and Preferences links of the no-source state. Icon above the label, 4 px apart, no background or outline at rest, 72 × 54 px (44 px high on the compact cover, narrower when the row cannot hold them); on hover a background of ink at 6 % (light ink at 8 % in dark mode). Pressed Favorite: filled icon, `aria-pressed`. Discussion is a link opened in a new tab.
- **Step:** Previous and Next, icon only (chevrons up and down) with an accessible name. Below 1024 px, 48 × 54 px inside the cover (44 px high on the compact cover), with the hover of the action buttons. From 1024 px, 48 × 48 px on the near-black beside the cover, cold-white icon, 1 px outline in line on dark that turns to secondary ink on hover.
- **Disabled:** 40 % opacity, no hover change.
- **Focus:** a 2 px ring, offset by 2 px, in the ink color of the surface it is drawn on (near-black or light ink on the cover, cold white on the dark background); the primary and action buttons add a 5 px halo in the surface color. Tab bar items draw the ring inside the tab.
- **Transitions:** 150 ms on color with the standard ease-out curve, no motion animation.

### Inputs / Fields

- **Link field:** the read-only link of the share fallback, inside a notice: 44 px high, near-black fill, 1 px line-on-dark border, 2 px corners, 12 px side padding, meta size in cold white, its label above it, 8 px apart. It takes the focus when the notice opens and selects its whole content.
- **Search field:** 44 px high, raised near-black fill, 1 px line-on-dark border, 2 px corners, the search icon 12 px in from the left in secondary ink, the text in the body size in cold white, the placeholder ("Search articles") in secondary ink and as its accessible name. Once it holds text, a 44 px Clear button (✕) at its right end. The keyboard's Enter key reads Search; submitting hides the keyboard.
- **Checkbox:** 20 px square, 2 px corners, 1 px secondary-ink border; checked, a cold-white fill with a near-black check. Its whole row (44 px, 12 px side padding, raised near-black on hover) is the label.
- **Language choice:** three equal 44 px segments (All, FR, EN), 8 px apart, outlined in line on dark, label in secondary ink; the selected one in cold white with near-black text. Radio buttons under the segments.
- **Interface language:** the language choice carried onto the cover, in Preferences: three equal 44 px segments (Automatic, Français, English), 8 px apart, at most 480 px wide together, outlined in secondary ink, label in the meta style at 600 in secondary ink, in ink on hover; the selected one filled in ink with its label in the cover color (light ink and dimmed cover in dark mode). Français and English are written in their own language whatever the interface language.
- **Switch:** the on/off control of Sources and Preferences: a 44 × 24 px rectangle with 2 px corners, never a pill, and a 16 px square knob 4 px from its edges, which slides 20 px to the right when on (150 ms, instant under reduced motion). Off: a 1.5 px secondary-ink outline and a secondary-ink knob; on: an ink fill (light ink in dark mode) and a knob in the cover color. A native checkbox with the switch role; its whole row is the label.
- **Keyword field:** 44 px high, no fill, 1 px secondary-ink border, 2 px corners, 12 px side padding, the body size in ink, the placeholder (Keyword to exclude) in secondary ink and as its accessible name; the Add button 8 px to its right, the keyboard's Enter key adds too. When an entry is refused (too long, duplicate, list full), its border turns to the error red and the message appears 8 px below it in the small style and the error red, the counter (3 / 50) on its right in secondary ink. Disabled while the list is full.
- **Focus:** ring as for buttons, around the segment for the language choices, around the rectangle of a switch.

### Cards / Containers

- **Cover:** the only container of the feed. Sharp corners, cold-white or dimmed background, no shadow, no border. Inner margins of 20 px.
- **State cover:** same template, an empty neutral band, the message in the title slot, and no rule, date or excerpt. End: primary Refresh. Error: primary Retry. No source: links to Sources and Preferences as action buttons in the action row, no primary. Loading and offline: the message only. Rate limit with an empty reserve: a state cover whose message counts the seconds down live; with articles left to read, a notice instead.

### Navigation

- **Tab bar (mobile):** five tabs, Feed, Search, Favorites, History, More. Near-black background, 60 px plus the bottom safe area. Icon above an 11.5 px label, 4 px apart. Inactive in secondary ink, cold white on hover; active in cold white with a 24 × 3 px mark at the top of the tab.
- **Sidebar navigation (desktop):** 240 px, 12 px padding, the 32 px logo and the Veyro name in a 56 px header, then Feed, Search, Favorites, History, a 1 px line-on-dark separator, Sources, Preferences, About. 44 px items, 2 px apart, icon then label 12 px apart, 12 px side padding; inactive in secondary ink, cold white on hover, current in cold white on the raised near-black.
- **More sheet (mobile):** the More tab opens a modal sheet from the bottom edge, over the tab bar: near-black, a 1 px line on dark at its top, 2 px top corners, overlaid panel shadow, the page dimmed behind it. The More heading in secondary ink with a 48 px Close icon button (raised near-black on hover), then Sources, Preferences and About as in the sidebar. The More tab is active while the sheet is open and on these three pages. The sheet closes on a choice, on Close, on Escape, on a tap outside and when the window reaches the sidebar layout. Decision of the project owner (2026-12-11).
- **Document title:** the label of the current page, then the app name: Search – Veyro, Recherche – Veyro.

### Feed pager

The vertical scroller of the feed: mandatory snapping, one stop per cover, no scroll chaining (the browser's pull-to-refresh stays off), no visible scrollbar. Only the current cover and its neighbors are rendered, and the neighbors are inert. A swipe, a wheel or trackpad gesture, an up or down arrow or Page key, Previous or Next moves one cover with a smooth scroll; a jump of several covers is instant, and every move is instant under reduced motion. No added animation.

### Popularity gauge

The popularity of the article (FEED-17), on the line of the date, 12 px after it: three bars 3 px wide and 2 px apart, rising from left to right (5, 8 and 11 px high, the cap height of the date), standing on the baseline of the date, sharp corners. As many bars as the level are filled with the secondary ink, from the left; the others take the neutral band, so that the scale always shows its three steps. Nothing at all when the article has no popularity: the date stays alone and nothing moves. Not interactive; its accessible name, also its tooltip, reads the level out of three (Popularity: 2 of 3). Only on the cover: list rows have none. The empty bars stand at 1.3 : 1 against the cover, on purpose: the level is carried by the filled ones, at 8 : 1 against the cover in light mode and 6.4 : 1 in dark mode, and by the accessible name.

### Cartouche

The band carried into lists: a small field in the theme color, 22 px high, 7 px side padding, theme name in 11.5 px capitals, sharp corners, one per theme, 2 px apart, at the start of the row, followed 8 px later by the source name. The theme choices of the Search filters sheet are labelled by the same cartouche.

### List row

Search, History and Favorites: cartouches and source on the first line, title in 17 px semibold 8 px below, date 4 px below it. The title is the link to the original, underlined on hover; its touch area reaches 12 px above and below the text, so that a one-line title offers 44 px. In Search only, the excerpt follows 6 px below the date, in the meta style and secondary ink, cut at 2 lines with an ellipsis, at most 68 characters wide; History and Favorites rows have none. On the right, stacked and vertically centered, the two row buttons: Favorite (pressed state as on the cover), then More actions (⋯), which opens the overflow menu. A row thus offers the four article actions of ART-05. Cover background, separating rule.

### Settings row

Sources and Preferences: a row of a cover panel, at least 56 px high, 14 px of padding above and below and 16 px on the sides, its content on the left and its switch on the right, 12 px apart. The whole row is the label of its switch and takes the hover of the action buttons; its links keep their own action. In Sources: the source name in the list title style; 8 px below, its cartouches, then 8 px apart its language code and access type (EN · API) and the host name of its root URL, a link opened in a new tab, underlined at 40 % of the ink and fully on hover, whose touch area reaches 14 px above and below the text (46 px); when the source is on but hidden by the language or theme preferences, 8 px below, the note "Hidden by your preferences" after the eye-off icon at 16 px, at 600 in ink, a link to Preferences that also describes the switch, whose touch area reaches 4 px above its text and down to the bottom of the row, drawn over the end of the host name's. In Preferences: the language name in the meta style at 600, or the theme cartouche. An excluded keyword takes a row of its own under the keyword form, in the meta style, with its Remove row button on the right.

### Overflow menu

Share and Discussion of a list row, in that order; Discussion is absent when the source has none. The More actions button stays even when the menu only holds Share, so that every row keeps the same layout. A panel at least 192 px wide, aligned with the right edge of the button, 4 px below it, or above it when the list has no room left below; on the cover color (dimmed cover in dark mode), 2 px corners, overlaid panel shadow; 44 px items, icon then label 12 px apart in the meta style, 16 px side padding. The first item takes the focus on opening. The menu closes on a choice, on Escape, on a tap outside, and when the list scrolls or the window resizes; after a choice or Escape, focus returns to the button.

### Filters sheet

The filters of Search (SEARCH-04). A modal panel on the near-black with the overlaid panel shadow, the page dimmed behind it with the near-black at 60 %: from the bottom edge below 1024 px (full width, at most 85 % of the screen height, 2 px top corners, line-on-dark top edge, the bottom safe area added below its footer), centered from 1024 px (480 px wide, at most 80 % of the screen height, 2 px corners, line-on-dark outline). Header: the "Filters" heading in the meta style at 600 and secondary ink, Reset (outlined, disabled while nothing is chosen) and Close (row button). Body, scrolling on its own: Language (the language choice), Themes (checkboxes labelled by cartouches, in two columns), Sources (checkboxes in catalog order, each with its name then its language code in secondary ink, in one column, two from 600 px); each group under a heading in the meta style at 600 and secondary ink, 20 px above it. Footer, under a line-on-dark rule: the primary Show results on the dark background. The choices apply when the sheet closes, whatever the way: Show results, Close, Escape, the back gesture or a tap outside.

### Confirmation dialog

Clear all of History (HIST-04) and of Favorites (FAV-03). A modal panel centered at every width, 16 px from the screen edges, at most 400 px wide, on the near-black with a line-on-dark outline, 2 px corners and the overlaid panel shadow, the page dimmed behind it with the near-black at 60 %. 24 px of padding: the question as a heading in the list title style, the consequence 8 px below it in the meta style and secondary ink, then 24 px below, aligned right and 8 px apart, Cancel (outlined) and the destructive button, which repeats the action (Clear all). Cancel takes the focus on opening, so that Enter never destroys by accident; Escape and a tap outside cancel.

### Non-blocking notice

Rate limiting while articles are left, copy confirmation (gone after 4 s), the copy-this-link field of the share fallback (stays until closed), the import summary of Favorites (gone after 4 s), the rejection of an import file and the storage failures of Favorites (stay until closed), and the installation banner of Safari on iOS and iPadOS (on the Feed at every launch outside the installed app until closed, then never again): a raised near-black strip with cold-white text in the meta style, 12 × 14 px padding, 2 px corners; a 44 px outlined Close button (line on dark, secondary ink on hover) when the notice can be dismissed. Placed as described in Layout.

### Brand mark

The logo is shown on a near-black background only (its square merges into the background, only the dot and the waves remain visible): at the top of the sidebar navigation, in the app icon and on the About page. Never on a cover. The favicon, shown on the browser's own background, is the logo with its corners rounded by an eighth of its side.

## Do's and Don'ts

### Do:

- **Do** set every article in the cover template: band (22 %, 96 to 184 px; 60 px on the compact cover), title, 1 px rule, date, cut excerpt, actions in the thumb zone.
- **Do** give every touch target 44 px at least on mobile, by its box or by a touch area reaching past its text.
- **Do** set every state in the same template: empty neutral band, the message in the title slot, no rule or date, at most one primary action.
- **Do** give each band its text color (near-black, white on AI violet) and check a contrast of at least 4.5 for any new color.
- **Do** keep the order Favorite, Share, Discussion, and offer Previous and Next at every screen size.
- **Do** offer the four article actions wherever an article appears (ART-05): open the original, Favorite, Share, and Discussion when the source has one.
- **Do** carry the source's `lang` attribute on every cover and every list row.
- **Do** give notices their own room in the flow, the covers shrinking for them.
- **Do** style the browser surfaces: selection in AI violet (#715EE6) with white text, focus ring in the ink color of the surface.
- **Do** apply every setting at once: no Save button.

### Don't:

- **Don't** set a title or a source name in capitals.
- **Don't** show a counter, a progress indicator or a "seen" mark in the feed.
- **Don't** use the terminal costume: decorative monospace font, phosphor green, blinking prompt.
- **Don't** borrow news-site urgency: "breaking", red badges, scrolling ticker.
- **Don't** overlay an icon column on the content the way social networks do.
- **Don't** lay a notice over a cover.
- **Don't** mark a list row's theme with a side bar: the cartouche carries it.
- **Don't** add a shadow, rounded corners, a gradient or a paper texture to a cover.
- **Don't** repeat the logo on covers.
