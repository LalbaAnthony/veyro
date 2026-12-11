# Surface: settings pages (`/sources`, `/settings`, `/about`)

## Scope and mode

Operate mode for Sources and Preferences, Read mode for About (lot 14). No new visual world: the feed's world applies (DESIGN.md, `app-pages-index-vue.md`), with the page header of History and Favorites (`app-pages-search-vue.md`).

## Job

Sources: see what Veyro reads and switch a source off or on. Preferences: shape the feed (article languages, themes, excluded keywords), choose the interface language, install the app. About: who publishes Veyro, how to reach them, what happens to the data, which sources are credited. Visited rarely, mostly once at setup, on a phone.

## Decisions confirmed by the user (2026-12-11)

- The rows of Sources and the settings of Preferences sit on the cover (cold white, dimmed cover in dark mode), as the list rows do; About stays on the near-black.
- The interface language offers three choices: Automatic (the language of the browser, the default; choosing it clears the stored choice), Français, English.
- About: the publisher is a private individual publishing on a non-professional basis, named, with the statement of article 1-1, II of the LCEN; a contact e-mail; a publication director; the host with its name, address and a contact e-mail. The values are below; the host publishes no phone number, so its contact e-mail stands in for it (ABOUT-01, amended on 2026-12-11).
- The rest of this brief, wording included, confirmed as written.

## Content

- Sources: the 18 sources of the catalog, in its order. Names up to 21 characters, one or two themes, a language, an access type (RSS, Atom, API), a root URL shown as its host name.
- Excluded keywords: 0 to 50 entries of 1 to 50 characters, a word or a phrase.
- About values (I18N-02: names and addresses are not translated):
  - Publisher: Anthony Lalba, private individual publishing on a non-professional basis. As allowed by article 1-1, II of the LCEN, the home address and phone number of the publisher are not published; they have been given to the host.
  - Contact: anthony.lalba@proton.me.
  - Publication director: Anthony Lalba.
  - Host: Hostinger International Ltd, 61 Lordou Vironos Street, 6023 Larnaca, Cyprus. Contact: compliance@hostinger.com.

## Layout

- Every page: the header of History and Favorites (visible `h1` on the near-black), then the content in the column of the list pages (720 px at most from 1024 px). Nothing to save: every change applies at once, and every page works offline.
- Sources: an introduction on the near-black, then one cover panel of 18 rows separated by the rule of the list rows. Row: the name in the list title style; below it the theme cartouches, the language code and the access type, then the host name of the root URL as a link to it; when the source is active but hidden by the language or theme preferences, the note "Hidden by your preferences", a link to Preferences. The switch on the right; the whole row toggles it, except the links.
- Preferences: sections, each a heading on the near-black then a cover panel. Interface language (three segments); Article languages (French, English, with a switch each); Themes (six rows, each labelled by its cartouche, with a switch); Excluded keywords (help, a field with an Add button, Enter adds, a counter "3 / 50", the entries with a Remove button each, an inline message for a too long keyword, a full list and a duplicate, which is not added); Installation (only when there is something to offer: the Install button when the browser offers it, the Share then "Add to Home Screen" steps in iOS and iPadOS Safari outside the installed app, "Veyro is installed on this device." in the installed app).
- Switch: a new component, a 44 × 24 px rectangle with 2 px corners (no pill), the knob square; off, a secondary-ink outline and knob; on, an ink fill and a cover-colored knob.
- About: the logo on the near-black with the Veyro name and a one-line description, then sections in the reading measure (68 characters): Publisher, Contact, Publication director, Host, Privacy, Sources (the credited sources with links to their sites).
- iOS installation banner (PWA-04): a non-blocking notice on the Feed, in iOS and iPadOS Safari outside the installed app, at every launch until closed; once closed it never comes back.

## States

- The browser refuses localStorage: a line at the top of Sources and Preferences says that the settings last for this visit.
- No source visible under the preferences: a line at the top of Sources and Preferences says that the feed will stay empty. Switching off the last source is allowed: the feed shows its no-source state (FEED-14).

## Wording (FR / EN)

| Key | FR | EN |
| --- | --- | --- |
| Sources introduction | Une source désactivée quitte ton flux. La recherche la couvre toujours. | A disabled source leaves your feed. Search still covers it. |
| Hidden note | Masquée par tes préférences | Hidden by your preferences |
| Storage refused | Ce navigateur n’enregistre pas tes réglages : ils valent pour cette visite. | This browser does not save your settings: they last for this visit. |
| No visible source | Aucune source n’est visible : ton flux restera vide. | No source is visible: your feed will stay empty. |
| Sections | Langue de l’interface, Langues des articles, Thèmes, Mots-clés exclus, Installation | Interface language, Article languages, Themes, Excluded keywords, Installation |
| Interface language | Automatique, Français, English | Automatic, Français, English |
| Article languages | Français, Anglais | French, English |
| Keywords help | Un article dont le titre ou l’extrait contient l’un de ces mots quitte ton flux. Mot entier, sans tenir compte des majuscules ni des accents : « java » masque « Java 21 », pas « JavaScript ». | An article whose title or excerpt contains one of these words leaves your feed. Whole words, ignoring case and accents: "java" hides "Java 21", not "JavaScript". |
| Keyword field, buttons | Mot-clé à exclure, Ajouter, Retirer « x » | Keyword to exclude, Add, Remove "x" |
| Keyword errors | Un mot-clé fait au plus 50 caractères. / 50 mots-clés au maximum : retires-en un pour en ajouter. / « x » est déjà dans la liste. | A keyword is 50 characters at most. / 50 keywords at most: remove one to add another. / "x" is already listed. |
| Install | Installe Veyro pour l’ouvrir depuis l’écran d’accueil, en plein écran. [Installer] | Install Veyro to open it from your home screen, full screen. [Install] |
| iOS steps | Dans Safari, touche Partager, puis « Sur l’écran d’accueil ». Une fois installée, Veyro garde tes favoris : Safari efface les données d’un site non installé après 7 jours sans visite. | In Safari, tap Share, then "Add to Home Screen". Once installed, Veyro keeps your favorites: Safari clears the data of a site that is not installed after 7 days without a visit. |
| Installed | Veyro est installée sur cet appareil. | Veyro is installed on this device. |
| iOS banner | Installe Veyro sur ton écran d’accueil : touche Partager, puis « Sur l’écran d’accueil ». Sinon, Safari efface tes favoris après 7 jours sans visite. | Add Veyro to your home screen: tap Share, then "Add to Home Screen". Otherwise Safari clears your favorites after 7 days without a visit. |
| About tagline | L’actualité tech de 18 sources, un article à la fois. | Tech news from 18 sources, one article at a time. |
| About sections | Éditeur, Contact, Direction de la publication, Hébergeur, Confidentialité, Sources | Publisher, Contact, Publication director, Host, Privacy, Sources |
| Publisher statement | Particulier publiant à titre non professionnel. Comme le permet l’article 1-1, II de la LCEN, l’adresse et le téléphone de l’éditeur ne sont pas publiés ; ils ont été communiqués à l’hébergeur. | Private individual, publishing on a non-professional basis. As allowed by article 1-1, II of the LCEN, the home address and phone number of the publisher are not published; they have been given to the host. |
| Privacy | Pas de compte, pas de pistage, pas de cookie tiers, aucune ressource tierce chargée. Tes favoris, ton historique et tes préférences restent dans ce navigateur. Pour composer ton flux, tes préférences et les articles vus récemment accompagnent chaque demande d’articles ; le serveur ne les conserve pas. Le serveur web tient des journaux techniques standards. | No account, no tracking, no third-party cookies, no third-party resource loaded. Your favorites, history and preferences stay in this browser. To build your feed, your preferences and the articles seen recently go with each request for articles; the server does not keep them. The web server keeps standard technical logs. |
| Credits | Veyro affiche le titre, la date et un extrait des articles de ces sources, et renvoie vers leur site. | Veyro shows the title, date and an excerpt of the articles of these sources, and links to their site. |
