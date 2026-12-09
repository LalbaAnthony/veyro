# Veyro — Spécifications fonctionnelles

Veyro est une web app progressive (PWA) de veille informatique. Elle agrège côté serveur des articles publiés par des sources tech publiques et les présente dans un fil vertical continu, à la manière d'un réseau social, sans compte utilisateur.

Documents liés : [architecture](architecture.md), [développement](development.md), [déploiement](deployment.md).

Les exigences portent un identifiant (`FEED-04`, `PREF-06`...) cité par la documentation technique et par les titres des tests.

## 1. Périmètre

### 1.1 Public

- Cercle restreint : quelques personnes qui connaissent l'URL. Veyro n'est ni promu ni indexé par les moteurs de recherche, mais reste joignable par quiconque possède l'URL.

### 1.2 Inclus

- Fil d'actualité vertical, page par défaut au lancement.
- Recherche dans tous les articles en base.
- Historique, favoris, liste des sources, préférences, page À propos.
- Fonctionnement hors ligne sur les données déjà présentes dans le navigateur.
- Interface en français et en anglais.

### 1.3 Exclus

- Compte, connexion, synchronisation entre appareils. Seul l'export/import des favoris transfère des données d'un appareil à l'autre.
- Scraping : aucune page d'article n'est jamais téléchargée par Veyro. Seuls les flux RSS/Atom et les API publiques des sources sont interrogés, y compris pour les extraits.
- Images d'articles, contenu intégral, lecteur intégré.
- Ajout de sources par l'utilisateur : le catalogue est défini dans le code.
- Notifications push, statistiques d'usage, suivi d'erreurs par un tiers, publicité.

## 2. Glossaire

| Terme                | Définition                                                                                                                   |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Source               | Site ou service dont Veyro collecte les articles via un flux RSS/Atom ou une API publique. Définie dans le code.             |
| Article              | Lien vers un contenu publié par une source, avec titre, extrait éventuel, date et source.                                    |
| Thème                | Catégorie attribuée à une source dans le code : dev, sécurité, IA, open source, infra, actu tech.                            |
| Session de fil       | Parcours du fil entre deux démarrages (FEED-01). Une session fige un ordre de mélange et un instant de référence.            |
| Instant de référence | Heure serveur au démarrage de la session.                                                                                    |
| Fenêtre récente      | Les 72 heures précédant l'instant de référence.                                                                              |
| Vu                   | Article affiché au moins 2 secondes dans le fil (FEED-08) ou ouvert depuis n'importe quel écran (ART-06).                    |
| Réserve              | Articles non vus téléchargés d'avance pour la session en cours, lisibles hors ligne.                                         |
| Lancement à froid    | Chargement de l'app alors qu'elle n'était pas en mémoire : ouverture de la PWA tuée, nouvel onglet, rechargement de la page. |

## 3. Principes

- P-01 Aucun compte. Toutes les données propres à l'utilisateur (préférences, articles vus, historique, favoris, réserve) sont stockées uniquement dans son navigateur.
- P-02 Le serveur ne conserve aucune donnée utilisateur. Les préférences et la liste des articles vus récents envoyées avec une requête du fil servent à la traiter ; elles ne sont ni stockées ni journalisées.
- P-03 La base de données serveur est jetable. Elle ne contient que les articles agrégés et l'état technique de la collecte, reconstructibles par une nouvelle collecte. Les données utilisateur survivent à un vidage de la base (ART-04).
- P-04 L'agrégation est faite côté serveur uniquement : les sources n'autorisent pas les appels depuis un navigateur (CORS).
- P-05 Veyro est frugal envers les sources (AGG-02).

## 4. Catalogue des sources

| Identifiant             | Nom                   | URL racine                         | Accès         | Langue | Thèmes           |
| ----------------------- | --------------------- | ---------------------------------- | ------------- | ------ | ---------------- |
| `hacker-news`           | Hacker News           | https://news.ycombinator.com       | API (Algolia) | EN     | dev, actu tech   |
| `lobsters`              | Lobsters              | https://lobste.rs                  | API (JSON)    | EN     | dev              |
| `dev-community`         | DEV Community         | https://dev.to                     | API (Forem)   | EN     | dev              |
| `journal-du-hacker`     | Journal du Hacker     | https://www.journalduhacker.net    | RSS           | FR     | dev, open source |
| `ars-technica`          | Ars Technica          | https://arstechnica.com            | RSS           | EN     | actu tech        |
| `the-register`          | The Register          | https://www.theregister.com        | RSS           | EN     | infra, actu tech |
| `techcrunch`            | TechCrunch            | https://techcrunch.com             | RSS           | EN     | actu tech        |
| `the-verge`             | The Verge             | https://www.theverge.com           | Atom          | EN     | actu tech        |
| `le-monde-informatique` | Le Monde Informatique | https://www.lemondeinformatique.fr | RSS           | FR     | infra, actu tech |
| `zdnet-fr`              | ZDNet France          | https://www.zdnet.fr               | RSS           | FR     | infra, actu tech |
| `linuxfr`               | LinuxFr.org           | https://linuxfr.org                | Atom          | FR     | open source      |
| `cert-fr`               | CERT-FR (ANSSI)       | https://www.cert.ssi.gouv.fr       | RSS           | FR     | sécurité         |
| `krebs-on-security`     | Krebs on Security     | https://krebsonsecurity.com        | RSS           | EN     | sécurité         |
| `simon-willison`        | Simon Willison        | https://simonwillison.net          | Atom          | EN     | IA, dev          |
| `github-blog`           | GitHub Blog           | https://github.blog                | RSS           | EN     | dev              |
| `infoq`                 | InfoQ                 | https://www.infoq.com              | RSS           | EN     | dev, infra       |
| `korben`                | Korben                | https://korben.info                | RSS           | FR     | actu tech        |
| `developpez`            | Developpez.com        | https://www.developpez.com         | RSS           | FR     | dev              |

- SRC-01 Chaque source a exactement une langue et un ou plusieurs thèmes, déclarés dans le code.
- SRC-02 Hacker News : seules les stories ayant atteint un score de 250 et publiées dans les 72 dernières heures sont collectées. Une story entre dans Veyro à la première collecte qui suit le franchissement du seuil.
- SRC-03 DEV Community : seuls les articles des 3 derniers jours ayant au moins 50 réactions sont collectés.
- SRC-04 Les autres sources sont collectées sans filtre : tous les éléments présents dans leur flux.
- SRC-05 Sources agrégatrices (Hacker News, Lobsters, Journal du Hacker) : l'article pointe vers le lien externe soumis, et porte un lien secondaire vers la page de discussion. Un élément sans lien externe (Ask HN, par exemple) pointe vers sa page de discussion et n'a pas de lien discussion séparé.
- SRC-06 Ajouter ou retirer une source se fait dans le code et prend effet au déploiement suivant. Une source ajoutée est active pour tous les utilisateurs (PREF-02). Les articles d'une source retirée ne sont plus servis, ni dans le fil ni dans la recherche ; ils restent dans les favoris et l'historique des utilisateurs.

## 5. Articles

- ART-01 Un article comporte : titre, nom de la source, date de publication, extrait en texte brut (500 caractères au plus, absent si la source n'en fournit pas), lien vers l'original, lien discussion si disponible (SRC-05). Aucune image, aucun HTML.
- ART-02 La date de publication est celle fournie par la source. Absente ou située dans le futur, elle est remplacée par la date de collecte.
- ART-03 Dédoublonnage : deux éléments dont l'URL normalisée est identique sont le même article. La première source collectée est retenue ; le doublon est ignoré entièrement, lien discussion compris. La normalisation ignore le schéma (`http`/`https`), le préfixe `www.`, le fragment et les paramètres de suivi (`utm_*` et équivalents).
- ART-04 L'identifiant d'un article est dérivé de son URL normalisée. Il est identique d'une collecte à l'autre, y compris après un vidage de la base : articles vus, historique et favoris restent valides.
- ART-05 Sur chaque écran qui affiche un article (fil, recherche, historique, favoris), l'article propose : ouvrir l'original, ouvrir la discussion (si disponible), favori, partager.
- ART-06 Ouvrir l'original ou la discussion ouvre le lien dans un nouvel onglet (dans le navigateur système pour l'app installée), marque immédiatement l'article comme vu et l'ajoute à l'historique, quel que soit l'écran d'origine.
- ART-07 Favori est une bascule. L'ajout stocke dans le navigateur une copie complète de l'article (ART-01), indépendante de la base serveur.
- ART-08 Partager utilise le partage natif de l'appareil (Web Share API) avec le titre et l'URL de l'original. Si le partage natif est indisponible, l'URL est copiée dans le presse-papiers avec une confirmation visible ; si la copie échoue, l'URL est affichée dans un champ sélectionnable.

## 6. Pages et navigation

| Page        | Route        | Rôle                                      |
| ----------- | ------------ | ----------------------------------------- |
| Fil         | `/`          | Page par défaut au lancement (section 7). |
| Recherche   | `/search`    | Section 8.                                |
| Historique  | `/history`   | Section 9.                                |
| Favoris     | `/favorites` | Section 10.                               |
| Sources     | `/sources`   | Section 11.                               |
| Préférences | `/settings`  | Section 12.                               |
| À propos    | `/about`     | Section 16.                               |

- NAV-01 Chaque page est accessible depuis toutes les autres. La disposition de la navigation relève de la phase de design.
- NAV-02 Quitter le fil puis y revenir conserve la session et la position dans le fil.

## 7. Fil

### 7.1 Sessions

- FEED-01 Une nouvelle session démarre uniquement au lancement à froid avec le réseau disponible, et via l'action Rafraîchir de l'écran de fin (FEED-12). Le retour au premier plan et la navigation entre pages ne démarrent pas de session.
- FEED-02 Lancement à froid sans réseau : aucune session ne démarre ; le fil présente la réserve existante, privée des articles vus depuis.
- FEED-03 Démarrer une session remplace la réserve. Les articles collectés après l'instant de référence n'apparaissent pas dans la session ; ils apparaîtront dans la suivante.

### 7.2 Ordre

- FEED-04 Phase 1 : les articles non vus de la fenêtre récente, dans un ordre aléatoire pondéré par la fraîcheur. Plus un article est récent, plus il a de chances d'arriver tôt : un article plus vieux de 24 heures a deux fois moins de poids (demi-vie de 24 heures). L'ordre est fixé pour toute la session.
- FEED-05 Phase 2 : une fois la phase 1 épuisée, les articles non vus publiés avant la fenêtre récente, du plus récent au plus ancien, jusqu'à la limite de rétention (AGG-03).
- FEED-06 Les deux phases ne présentent que les articles visibles selon les préférences (PREF-06).
- FEED-07 Un article vu n'est plus jamais proposé dans une session ultérieure. Dans la session en cours, l'utilisateur peut revenir en arrière sur les articles déjà affichés.

### 7.3 Lecture

- FEED-08 Un article devient vu lorsqu'il est l'article courant du fil pendant 2 secondes continues, app au premier plan. Le compteur repart de zéro si l'article change ou si l'app passe en arrière-plan. Un article vu entre dans l'historique (HIST-01).
- FEED-09 Tactile : un article à la fois, en plein écran. Le doigt glisse vers le haut pour passer à l'article suivant, vers le bas pour revenir au précédent. Le rafraîchissement natif par tirer-vers-le-bas du navigateur est désactivé dans le fil.
- FEED-10 Desktop : un geste de molette ou de trackpad fait avancer ou reculer d'exactement un article ; les flèches haut/bas et Page Up/Page Down font de même.

### 7.4 Réserve et états

- FEED-11 Tant que le réseau est disponible, l'app maintient une réserve d'au plus 200 articles non vus pour la session. Le premier article s'affiche dès réception du premier lot ; la réserve se complète en arrière-plan.
- FEED-12 Quand les deux phases sont épuisées, le fil affiche un écran de fin (« tu as tout vu ») avec une action Rafraîchir qui démarre une nouvelle session.
- FEED-13 Sans réseau et réserve épuisée, le fil affiche un état « hors ligne », distinct de l'écran de fin. Le chargement reprend automatiquement au retour du réseau, dans la même session.
- FEED-14 Si les préférences ne laissent aucune source visible, le fil affiche un état vide dédié qui renvoie aux pages Sources et Préférences.
- FEED-15 Un changement de préférences pendant la session s'applique immédiatement à la réserve et aux chargements suivants, sans redémarrer la session.
- FEED-16 En cas d'erreur serveur, le fil continue sur la réserve. Si la réserve est vide, il affiche un état d'erreur avec une action Réessayer.

## 8. Recherche

- SEARCH-01 La recherche porte sur le titre et l'extrait de tous les articles en base, soit les 90 derniers jours (AGG-03). Elle est insensible à la casse et aux accents, et reconnaît les variantes d'un mot (pluriels, conjugaisons) selon la langue de la source, français ou anglais.
- SEARCH-02 Syntaxe : mots séparés par des espaces (tous requis), guillemets pour une expression exacte, `-mot` pour exclure un mot, `or` entre deux mots pour l'un ou l'autre.
- SEARCH-03 Les résultats sont triés par pertinence ; une correspondance dans le titre pèse plus qu'une correspondance dans l'extrait. À pertinence égale, l'article le plus récent passe devant.
- SEARCH-04 Filtres optionnels, combinables : une ou plusieurs sources ; une langue (toutes, FR ou EN) ; un ou plusieurs thèmes (un article correspond si sa source porte au moins un des thèmes choisis).
- SEARCH-05 Les préférences ne s'appliquent pas à la recherche : elle couvre toute la base, sources désactivées, langues et thèmes désactivés, mots-clés exclus et articles vus compris.
- SEARCH-06 La requête compte de 2 à 200 caractères. Elle part après 300 ms sans frappe ou à la validation. Les résultats arrivent par pages de 20, chargées au défilement, jusqu'à 500 résultats.
- SEARCH-07 Aucun résultat : un message dédié s'affiche.
- SEARCH-08 Sans réseau, la page affiche un message « connexion requise ». Aucune recherche locale n'est faite.

## 9. Historique

- HIST-01 L'historique liste les articles vus (FEED-08, ART-06), du plus récemment vu au plus ancien.
- HIST-02 Un article vu à nouveau remonte en tête ; il n'apparaît jamais deux fois.
- HIST-03 L'historique conserve au plus 500 articles ; au-delà, les plus anciens sont supprimés.
- HIST-04 L'action Tout effacer, après confirmation, vide la liste. Elle ne touche pas l'ensemble des articles vus utilisé par le fil : les articles vus ne réapparaissent pas.
- HIST-05 Il n'y a pas de suppression individuelle.
- HIST-06 Chaque entrée est une copie locale de l'article : l'historique est consultable hors ligne et après un vidage de la base serveur.
- HIST-07 Aucune action ne réinitialise l'ensemble des articles vus ; seul l'effacement des données du site par le navigateur le fait.

## 10. Favoris

- FAV-01 La page liste les favoris, du plus récemment ajouté au plus ancien. Chaque favori est une copie locale complète de l'article (ART-07), consultable hors ligne et après un vidage de la base serveur.
- FAV-02 Un favori se retire avec le bouton favori de l'article, sur n'importe quel écran.
- FAV-03 L'action Tout effacer, après confirmation, vide les favoris.
- FAV-04 Export : la page Favoris télécharge un fichier JSON nommé `veyro-favorites-AAAA-MM-JJ.json` contenant tous les favoris. Format dans [architecture](architecture.md#format-dexport-des-favoris).
- FAV-05 Import : la page Favoris accepte un fichier exporté par Veyro et le fusionne sans doublon ; pour un même article, le favori déjà présent est conservé. Un résumé indique le nombre de favoris importés et déjà présents. Un fichier invalide est refusé entièrement, avec un message d'erreur, et rien n'est importé.
- FAV-06 Au premier favori ajouté, l'app demande au navigateur le stockage persistant, qui réduit le risque d'effacement automatique sans le supprimer.

## 11. Page Sources

- SRCP-01 La page liste le catalogue (section 4) : nom, URL racine sous forme de lien, type d'accès (RSS, Atom, API), langue, thèmes, et un interrupteur d'activation.
- SRCP-02 L'interrupteur règle la préférence « sources actives » (PREF-02).
- SRCP-03 Une source active mais masquée par les préférences de langue ou de thèmes porte une indication « masquée par tes préférences ».
- SRCP-04 La page fonctionne hors ligne : le catalogue est embarqué dans l'app.

## 12. Préférences

- PREF-01 Les préférences sont stockées dans le navigateur. La page Préférences règle les langues des articles, les thèmes, les mots-clés exclus, la langue d'interface, et donne accès à l'installation (PWA-04). L'activation des sources se règle sur la page Sources.
- PREF-02 Sources actives : toutes par défaut. L'utilisateur désactive des sources ; une source ajoutée au catalogue est active d'office.
- PREF-03 Langues des articles : FR et EN, toutes deux actives par défaut.
- PREF-04 Thèmes : dev, sécurité, IA, open source, infra, actu tech, tous actifs par défaut. Un thème ajouté au code est actif d'office. Une source est visible si au moins un de ses thèmes est actif.
- PREF-05 Mots-clés exclus : liste vide par défaut, 50 entrées au plus, de 1 à 50 caractères chacune. Une entrée est un mot ou une expression de plusieurs mots. Elle masque un article si elle apparaît en mot entier dans son titre ou son extrait, sans tenir compte de la casse ni des accents : « Java » masque « Java 21 » mais pas « JavaScript ». Les doublons sont ignorés.
- PREF-06 Un article est visible dans le fil si sa source est active, si la langue de sa source est active, si au moins un thème de sa source est actif, et si aucun mot-clé exclu ne correspond.
- PREF-07 Seules les requêtes du fil transmettent les préférences de filtrage au serveur, accompagnées de la liste des articles vus de la fenêtre récente (P-02). Les autres requêtes ne les transmettent pas.
- PREF-08 Langue d'interface : français ou anglais. Par défaut, français si la langue du navigateur commence par `fr`, anglais sinon. Elle n'est jamais utilisée pour filtrer les articles.

## 13. Hors ligne et PWA

- PWA-01 Veyro est installable comme application (manifeste, service worker) et servi exclusivement en HTTPS.
- PWA-02 Comportement sans réseau :

| Page                           | Sans réseau                                           |
| ------------------------------ | ----------------------------------------------------- |
| Fil                            | Réserve de la session (FEED-02, FEED-13).             |
| Recherche                      | Message « connexion requise » (SEARCH-08).            |
| Historique, Favoris            | Complets, export compris ; l'import fonctionne aussi. |
| Sources, Préférences, À propos | Complètes.                                            |

- PWA-03 Mise à jour silencieuse : une nouvelle version est téléchargée en arrière-plan et devient active au lancement à froid suivant, une fois toutes les fenêtres de l'app fermées. Aucune invite n'est affichée.
- PWA-04 Invitation à l'installation, discrète. Sur Android et desktop Chromium, un bouton Installer apparaît dans les Préférences quand le navigateur le permet. Sur iOS/iPadOS Safari, hors app installée, un bandeau non bloquant explique au premier lancement la manipulation « Partager > Sur l'écran d'accueil » ; une fois fermé il ne revient pas, et les mêmes instructions restent disponibles dans les Préférences. Motif : Safari efface le stockage d'un site non installé après 7 jours sans visite, favoris compris.

## 14. Agrégation

- AGG-01 Le service d'agrégation collecte les sources toutes les heures, et une fois à son démarrage.
- AGG-02 Frugalité : chaque source a un intervalle minimal entre deux collectes, défini dans le code, de 60 minutes par défaut quand la source ne publie pas de limite. Veyro n'envoie jamais deux requêtes simultanées au même site, utilise les requêtes conditionnelles (le contenu n'est retransmis que s'il a changé), respecte les délais imposés par une source qui le demande, espace ses tentatives après chaque échec (jusqu'à 24 heures), et s'identifie avec l'URL de Veyro.
- AGG-03 Rétention : un article est supprimé 90 jours après sa date de publication. La purge s'exécute chaque nuit.
- AGG-04 L'échec d'une source n'affecte pas les autres ; ses articles déjà collectés restent servis.
- AGG-05 Un article publié par une source apparaît dans Veyro au plus tard une heure environ après sa présence dans le flux de la source, hors source en échec ou en attente imposée.
- AGG-06 Après un vidage de la base, la collecte au démarrage repeuple Veyro avec ce que les sources exposent encore, souvent quelques jours ; le fil et la recherche sont limités d'autant jusqu'à ce que la rétention se reconstitue.

## 15. Langues

- I18N-01 Tout texte de l'interface existe en français et en anglais.
- I18N-02 Les articles sont affichés dans leur langue d'origine, sans traduction. Les noms de sources ne sont pas traduits ; les noms de thèmes le sont.
- I18N-03 Les dates sont affichées selon la langue d'interface et le fuseau horaire du navigateur.

## 16. À propos et confidentialité

- ABOUT-01 La page À propos indique : l'éditeur (identité, ou pour un particulier non professionnel, mention que son identité a été communiquée à l'hébergeur) et un moyen de contact ; l'hébergeur (nom, adresse, téléphone) ; une note de confidentialité ; la liste des sources créditées avec leurs liens.
- ABOUT-02 La note de confidentialité indique : aucun compte, aucun pistage, aucun cookie tiers, aucune ressource tierce chargée ; préférences et articles vus récents transmis avec les requêtes du fil sans être conservés ; journaux techniques standard du serveur web.
- ABOUT-03 Veyro demande aux moteurs de recherche de ne pas l'indexer.

## 17. Plateformes

- PLAT-01 Plateformes supportées et testées, versions courante et précédente : Android (Chrome), iOS et iPadOS (Safari, navigateur et app installée), desktop Chromium (Chrome, Edge).
- PLAT-02 Firefox et Safari macOS ne sont pas supportés officiellement. Rien n'y est bloqué et les replis s'y appliquent (ART-08), mais ils ne sont pas testés.

## 18. Exigences non fonctionnelles

- NFR-01 L'API limite le nombre de requêtes par adresse IP. Au-delà, l'app affiche un message indiquant le délai avant de réessayer ; la réserve reste lisible.
- NFR-02 Dimensionnement : quelques utilisateurs simultanés, un VPS unique.
- NFR-03 L'app ne charge aucune ressource tierce (police, script, image, statistiques) : tout est servi par Veyro.
- NFR-04 Les données stockées dans le navigateur sont bornées : réserve de 200 articles, historique de 500 articles, articles vus conservés 90 jours après leur publication. Seuls les favoris ne sont pas bornés.

## Annexe A. Clarifications du cahier des charges initial

| Énoncé initial                                             | Spécification retenue                                                                                                                                          |
| ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| « On swipe vers le bas pour passer à l'article suivant »   | Le doigt glisse vers le haut (convention des fils verticaux) ; le geste vers le bas entrait en conflit avec le rafraîchissement natif du navigateur (FEED-09). |
| « Fil d'actualité continu, à l'infini »                    | Fil fini : deux phases puis écran de fin avec Rafraîchir (FEED-04, FEED-05, FEED-12).                                                                          |
| « Service qui tourne la nuit et/ou à intervalle régulier » | Collecte horaire et au démarrage ; seule la purge est nocturne (AGG-01, AGG-03).                                                                               |
| « Limite par source définie dans le code ? »               | Oui : intervalle minimal par source, 60 minutes par défaut (AGG-02).                                                                                           |
| « Préférences renvoyées au serveur à chaque requête »      | Préférences définies (section 12) et transmises uniquement par les requêtes du fil ; la recherche les ignore (PREF-07, SEARCH-05).                             |
| « Jamais rien à scrapper »                                 | Confirmé, y compris pour les images et les extraits : aucune page d'article n'est téléchargée (section 1.3).                                                   |
| « Liste des sources : au moins nom + URL racine »          | Plus type d'accès, langue, thèmes et activation (SRCP-01).                                                                                                     |
| « Un service Nuxt SPA pour le front-end »                  | L'API est servie par le même service Nuxt (Nitro) ; l'agrégateur est un service distinct. Détails dans [architecture](architecture.md).                        |
| Secrets GitHub attendus                                    | `GITHUB_TOKEN` est fourni automatiquement ; `DB_PASSWORD`, `DEPLOY_PATH` et `SSH_KNOWN_HOSTS` sont ajoutés. Détails dans [déploiement](deployment.md).         |
