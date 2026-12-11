# Surface: list pages (`/search`, then `/history` and `/favorites`)

## Scope and mode

Operate mode. The Search page (`app/pages/search.vue`, lot 12) with all its states, and the list pattern it introduces, reused by History and Favorites (lot 13): page header, list row, overflow menu, list states. No new visual world: the feed's world applies (DESIGN.md, `app-pages-index-vue.md`).

## Job

Search: find again an article glimpsed in the feed, or see what the sources said about a topic over the last 90 days. Phone in hand, a short session: type a few words, scan the titles, open one or keep it. History: get back to an article seen earlier. Favorites: what was set aside, exportable to another device.

## Decisions confirmed by the user (2026-12-11)

- Search field at the top of the page, sticky while the results scroll.
- Filters behind a Filters button next to the field, carrying the count of active filters, which opens a modal sheet from the bottom edge (the pattern of the More sheet) with three groups: language (All, FR, EN), themes, sources.
- Before the first query, a short syntax help (exact phrase in quotes, `-word`, `or`); it goes away once results show.
- History and Favorites: the page actions are visible buttons in the page header (History: Clear all; Favorites: Export, Import, Clear all).
- Search rows add the excerpt, cut at 2 lines, so that a match in the excerpt shows; History and Favorites rows stay without it.
- The filter changes apply when the sheet closes, whatever the way it closes: one request per visit, no cancel, a Reset inside.
- In the sheet, each theme is labelled by its cartouche: the Band-Only Rule extends to the filters sheet.
- The rest of this brief, wording included, confirmed as written.

## Content ranges

Query from 2 to 200 characters. Results by pages of 20, up to 500. Titles from 20 to 300 characters, original case kept; source names up to 21 characters; one or two themes per source; FR and EN mixed in one list. Dates from a few minutes to 90 days old. Discussion link on Hacker News, Lobsters and Journal du Hacker only.

## Layout

- Header on the near-black, sticky: the search field (44 px, raised near-black fill, 1 px line-on-dark border, 2 px corners, search icon at its start, a Clear button at its end once it holds text), then the Filters button (44 px, outlined on dark, icon and label, the count after the label when filters are active). The page title is the tab: a visually hidden `h1`, as on the feed.
- Results: one column of list rows on the cold-white cover (dimmed in dark mode), sharp corners, rows separated by a rule at 14 % of the ink; the margins of the cover below 1024 px (8 px compact, 24 px medium); from 1024 px a centered column at most 720 px wide.
- List row (DESIGN.md): cartouches and source on the first line, title in 17 px semibold as the link to the original, date below; Favorite then More actions stacked on the right, 48 × 48 px. On Search only, the excerpt after the date, as on the cover, cut at 2 lines, in secondary ink.
- Overflow menu (DESIGN.md): Share, then Discussion when the source has one.
- Notices (copy confirmation, link field of the share fallback) as on the feed, above the tab bar.
- Filters sheet: modal `<dialog>`, from the bottom edge below 1024 px, a centered panel at most 480 px wide from 1024 px. Filters heading and Close; Language as three radio buttons; Themes as six checkboxes, each labelled by its cartouche; Sources as 18 checkboxes in catalog order, name then language code. Footer: Reset, and the primary Show results. The changes apply when the sheet closes, whatever the way it closes, as one request.
- History and Favorites header (lot 13): the title as a visible `h1` on the near-black, the page buttons after it, wrapping under it below 600 px.

## Behavior

- The query is sent 300 ms after the last keystroke once it holds 2 characters, or at once on submit, which also hides the keyboard. Submitting a single character shows the "2 characters at least" message; emptying the field brings the help back.
- A new query or filter set replaces the results and scrolls the list to its top; the previous results stay until the new page arrives, under a "Searching…" status.
- The next page loads when the end of the list comes near, while the API reports more and fewer than 500 results are shown; after 500, an end note.
- The query, the filters, the results and the scroll position stay in memory while the app is open: leaving Search and coming back finds them. Nothing goes to the URL or to the browser storage.
- Opening the original or the discussion marks the article seen and adds it to the history (ART-06); Favorite and Share behave as on the feed (ART-07, ART-08).

## States

In the list area, as one line or a short paragraph in the meta style, cold white on the near-black, no band: the syntax help before the first query; "Searching…" (live region); no result (SEARCH-07), with a hint to remove the filters when some are active; connection required offline (SEARCH-08), the search resuming on its own when the network comes back; server error with Retry as the primary button; rate limited with the seconds counted down, then an automatic retry (NFR-01); a failed next page shows its message and Retry at the end of the list, the results above it staying.

## Wording (FR / EN)

| Key | FR | EN |
| --- | --- | --- |
| Field label | Rechercher des articles | Search articles |
| Clear the field | Effacer | Clear |
| Filters button | Filtres, Filtres (2) | Filters, Filters (2) |
| Sheet groups | Langue (Toutes, FR, EN), Thèmes, Sources | Language (All, FR, EN), Themes, Sources |
| Sheet actions | Réinitialiser, Afficher les résultats | Reset, Show results |
| Help | Titres et extraits des 90 derniers jours, toutes sources. Tous les mots sont requis. « "faille zero-day" » : l’expression exacte. « rust -jeu » : sans ce mot. « zig or rust » : l’un ou l’autre. | Titles and excerpts of the last 90 days, every source. Every word is required. "zero-day flaw" in quotes: the exact phrase. rust -game: without that word. zig or rust: either one. |
| Too short | Tape au moins 2 caractères. | Type at least 2 characters. |
| Searching | Recherche… | Searching… |
| No result | Aucun article ne correspond. Retire des filtres pour élargir la recherche. | No article matches. Remove filters to widen the search. |
| Offline | La recherche a besoin d’une connexion. Elle reprendra dès que le réseau revient. | Search needs a connection. It will resume as soon as the network is back. |
| Error | Le serveur ne répond pas. Réessayer | The server is not responding. Retry |
| Rate limited | Trop de requêtes. Nouvel essai dans {seconds} s. | Too many requests. Retrying in {seconds} s. |
| 500 cap | Les 500 premiers résultats sont affichés. Précise ta recherche pour voir les autres. | The first 500 results are shown. Refine the search to see the others. |
| Row menu button | Plus d’actions | More actions |

## Anti-goals

No result counter, no relevance score, no highlighted match, no recent searches, no suggestion while typing, no theme color outside the cartouches, no card per result.

## History and Favorites (lot 13)

### Decisions confirmed by the user (2026-12-11)

- On the Favorites page, a favorite removed with its row's bookmark stays in the list, its bookmark empty, until the user leaves the page: a mistake is undone with one tap, and the list does not move under the finger.
- The confirmation dialog of Clear all sits on the near-black, like the More and Filters sheets; its destructive button takes the light error red (#FF8A73) in both modes.
- The import summary and the invalid file error are non-blocking notices above the tab bar, like the share notices: the summary goes away after 4 s, the error stays until closed.
- The rest of this section, wording included, confirmed as written.

### Layout

- Header on the near-black: the visible `h1` (Historique, Favoris), then the page buttons, outlined on dark with an icon: History, Clear all (trash icon); Favorites, Export (download icon), Import (upload icon), Clear all. Below 600 px the buttons wrap under the title. Clear all and Export are disabled while the list is empty; Import stays available.
- List: the rows of Search without the excerpt, in the same column, scrolling in their own area between the header and the notices. All the entries at once: at most 500 in History; Favorites are unbounded but local.
- The row date stays the publication date of the article, as in the feed and Search.
- Confirmation dialog of Clear all: a modal `<dialog>` with the overlaid panel shadow and the page dimmed behind it, centered at every width, at most 400 px wide; a heading, one sentence, then Cancel (outlined) and the destructive confirmation in error red. Cancel takes the focus on opening; Escape and a tap outside cancel.

### Behavior

- Each page reads its list when it opens, so the order is the one of that moment. Opening an article from History marks it seen again: it moves to the top on the next visit, not under the user's finger (HIST-02).
- Export downloads `veyro-favorites-YYYY-MM-DD.json` (local date) at once, no dialog.
- Import opens the file picker (`.json`); the whole file is validated before any write; the favorites it brings are merged, the ones already present are kept as they are (FAV-05); the list is read again, then the summary shows.
- History and Favorites work offline: nothing is fetched.

### States

- Empty History: one paragraph in the column, meta style, cold white on the near-black.
- Empty Favorites: the same, with the way to add one.
- A storage failure (IndexedDB refused) shows a message in place of the list.

### Wording (FR / EN)

| Key | FR | EN |
| --- | --- | --- |
| Clear all button | Tout effacer | Clear all |
| Export, Import | Exporter, Importer | Export, Import |
| History empty | Aucun article vu pour l’instant. Un article du flux arrive ici après 2 secondes à l’écran, ou dès que tu l’ouvres. | No article seen yet. A feed article lands here after 2 seconds on screen, or as soon as you open it. |
| Favorites empty | Aucun favori. Touche le signet d’un article pour le garder ici, même hors connexion. | No favorites. Tap the bookmark of an article to keep it here, even offline. |
| Confirm, History | Effacer l’historique ? Les articles déjà vus ne reviendront pas dans le flux. Annuler, Tout effacer | Clear the history? Articles already seen will not come back in the feed. Cancel, Clear all |
| Confirm, Favorites | Effacer tous les favoris ? C’est définitif : exporte-les d’abord pour les garder. Annuler, Tout effacer | Clear all favorites? This cannot be undone: export them first to keep them. Cancel, Clear all |
| Import summary | {imported} favoris importés, {present} déjà présents. (singular forms included) | {imported} favorites imported, {present} already present. |
| Import, empty file | Ce fichier ne contient aucun favori. | This file holds no favorites. |
| Import, invalid file | Ce fichier n’est pas un export de favoris Veyro. Rien n’a été importé. | This file is not a Veyro favorites export. Nothing was imported. |
| Storage failure | Impossible de lire les données de ce navigateur. | The data of this browser cannot be read. |
