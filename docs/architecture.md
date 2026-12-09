# Veyro — Architecture

Document de conception : ce que le système est, et pourquoi. Les exigences citées (`FEED-04`...) renvoient aux [spécifications](specifications.md). Le développement local est décrit dans [development.md](development.md), la production dans [deployment.md](deployment.md).

## Vue d'ensemble

```mermaid
flowchart LR
  subgraph Browser[Navigateur]
    SPA[SPA Nuxt]
    SW[Service worker]
    Store[(IndexedDB + localStorage)]
    SPA --- SW
    SPA --- Store
  end
  subgraph VPS
    Apache[Apache : TLS, reverse proxy]
    subgraph Compose[docker compose, profil prod]
      App[app-prod : Nitro, SPA + /api]
      Agg[aggregator-prod : collecte et purge]
      DB[(db : PostgreSQL 18)]
    end
  end
  Sources[(Sources RSS / Atom / API)]
  SPA -- HTTPS --> Apache
  Apache -- "127.0.0.1:PORT" --> App
  App --> DB
  Agg --> DB
  Agg -- HTTPS --> Sources
```

| Composant      | Rôle                                                                                                                                                                         |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SPA Nuxt       | Interface (fil, recherche, historique, favoris, sources, préférences, à propos). Détient toutes les données utilisateur.                                                     |
| Service worker | Précache du shell et des assets pour le hors ligne. Ne met jamais en cache les réponses de `/api`.                                                                           |
| `app` (Nitro)  | Sert la SPA et l'API JSON (`/api/feed`, `/api/search`, `/api/health`). Applique les migrations au démarrage. Sans état hormis le compteur de limitation de débit en mémoire. |
| `aggregator`   | Processus Node distinct, même image que `app` : collecte horaire des sources, purge nocturne.                                                                                |
| `db`           | PostgreSQL. Jetable : articles et état de collecte uniquement (P-03).                                                                                                        |
| Apache         | Sur l'hôte, hors Docker. Termine le TLS et proxifie tout le trafic vers `app`.                                                                                               |

## Stack

| Élément          | Choix                                                           | Note                                                                                  |
| ---------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Runtime          | Node 26 (LTS active), image `node:26-alpine`                    | `engines.node` : `>=22` (skill typescript-strict).                                    |
| Framework        | Nuxt 4, `ssr: false`, preset Nitro `node-server`                | API en routes serveur Nitro dans le même service.                                     |
| Langage          | TypeScript `~6.0`                                               | TypeScript 7 est exclu tant que typescript-eslint ne le supporte pas (peer `<6.1.0`). |
| Validation       | Zod 4                                                           | Toutes les entrées brutes (voir [development.md](development.md#entrées-brutes)).     |
| Base             | PostgreSQL 18, image `postgres:18-alpine`, extension `unaccent` | La 19.0 date du 2026-11-19, trop récente.                                             |
| Accès base       | Drizzle ORM, drizzle-kit, driver postgres.js                    | Schéma TypeScript, migrations SQL versionnées.                                        |
| PWA              | @vite-pwa/nuxt (Workbox, `generateSW`)                          |                                                                                       |
| i18n             | @nuxtjs/i18n                                                    | FR, EN.                                                                               |
| Stockage client  | IndexedDB via `idb`, localStorage                               |                                                                                       |
| Planification    | croner                                                          | Dans le processus agrégateur.                                                         |
| XML              | fast-xml-parser                                                 | RSS 2.0 et Atom 1.0, validés ensuite par Zod.                                         |
| Bundles Node     | esbuild                                                         | `dist/aggregator.mjs`, `dist/migrate.mjs`.                                            |
| Tests            | Vitest, Playwright                                              |                                                                                       |
| Données factices | @faker-js/faker                                                 | Dépendance de dev uniquement.                                                         |
| Lint             | ESLint, typescript-eslint, @nuxt/eslint                         |                                                                                       |

## Structure du dépôt

```
.
├── app/                   # client Nuxt (srcDir)
│   ├── pages/  components/  composables/  layouts/
│   ├── storage/           # accès IndexedDB et localStorage
│   ├── types/
│   └── validation/        # lecture du stockage navigateur, fichier d'import
├── server/
│   ├── api/               # handlers Nitro : feed.post.ts, search.get.ts, health.get.ts
│   ├── middleware/        # limitation de débit, en-têtes
│   ├── db/                # schema.ts, client.ts, migrations/, seed.ts
│   ├── feed/  search/     # logique métier des requêtes
│   ├── aggregator/        # main.ts, scheduler, fetch, adaptateurs, purge
│   ├── sources/           # registre de collecte (endpoints, intervalles, filtres)
│   ├── migrate.ts
│   ├── types/
│   └── validation/        # variables d'environnement, charges utiles des sources
├── shared/                # code isomorphe, client et serveur
│   ├── catalog/           # catalogue des sources et thèmes, calcul de visibilité
│   ├── text/              # normalisation de texte, correspondance des mots-clés
│   ├── types/
│   └── validation/        # schémas du contrat d'API
├── i18n/locales/          # fr.json, en.json
├── public/
├── tests/                 # unit/, integration/, app/, e2e/, fixtures/, types/
├── docs/
├── Dockerfile.dev  Dockerfile.prod  .dockerignore
├── docker-compose.yml  .env.example
├── apache.conf
└── nuxt.config.ts  drizzle.config.ts  eslint.config.js  vitest.config.ts  playwright.config.ts  package.json
```

- Les modules de `server/` hors `server/api/` et `server/middleware/` n'importent rien de Nitro ni de h3 : l'agrégateur, le script de migration et le seeder les réutilisent hors du serveur Nitro.
- `shared/` ne contient que du code exécutable dans le navigateur et dans Node.

## Modèle de données

Base `veyro`, utilisateur `veyro`. Le catalogue des sources vit dans le code : il n'y a pas de table `sources`.

### Table `articles`

| Colonne          | Type          | Contraintes                                | Rôle                                                                                 |
| ---------------- | ------------- | ------------------------------------------ | ------------------------------------------------------------------------------------ |
| `id`             | `text`        | clé primaire                               | Identifiant stable dérivé de l'URL normalisée (voir plus bas).                       |
| `url`            | `text`        | non nul                                    | URL de l'original, `http`/`https` uniquement, paramètres de suivi retirés.           |
| `discussion_url` | `text`        | nullable                                   | Page de discussion (SRC-05).                                                         |
| `source_id`      | `text`        | non nul                                    | Identifiant du catalogue, vérifié à l'insertion.                                     |
| `language`       | `text`        | non nul, `CHECK (language IN ('fr','en'))` | Langue de la source au moment de la collecte ; choisit la configuration plein texte. |
| `title`          | `text`        | non nul, 300 caractères au plus            | Texte brut.                                                                          |
| `excerpt`        | `text`        | nullable, 500 caractères au plus           | Texte brut.                                                                          |
| `published_at`   | `timestamptz` | non nul                                    | ART-02.                                                                              |
| `collected_at`   | `timestamptz` | non nul, défaut `now()`                    | Borne les sessions (FEED-03).                                                        |
| `match_text`     | `text`        | non nul                                    | Titre et extrait normalisés pour les mots-clés exclus.                               |
| `search_vector`  | `tsvector`    | non nul                                    | Index plein texte, calculé à l'insertion.                                            |

Index : `(published_at DESC, id)`, `(source_id, published_at DESC)`, `GIN (search_vector)`.

### Table `source_states`

| Colonne                | Type                   | Rôle                                              |
| ---------------------- | ---------------------- | ------------------------------------------------- |
| `source_id`            | `text`, clé primaire   |                                                   |
| `last_attempt_at`      | `timestamptz` nullable |                                                   |
| `last_success_at`      | `timestamptz` nullable |                                                   |
| `next_allowed_at`      | `timestamptz` nullable | Avant cette date, la source n'est pas interrogée. |
| `etag`                 | `text` nullable        | Requête conditionnelle `If-None-Match`.           |
| `last_modified`        | `text` nullable        | Requête conditionnelle `If-Modified-Since`.       |
| `consecutive_failures` | `integer`, défaut 0    | Espacement après échec.                           |
| `last_error`           | `text` nullable        | Diagnostic, visible dans les journaux et en base. |

La perte de cette table (vidage) se traduit seulement par une collecte immédiate et non conditionnelle de chaque source.

### Identité des articles

L'identifiant est calculé ainsi (`shared/text/url.ts`, testé sur des cas réels) :

1. Parser l'URL ; rejeter tout schéma autre que `http` et `https`.
2. Retirer le fragment, les paramètres `utm_*`, `fbclid`, `gclid`, `mc_cid`, `mc_eid`, `ref`, `ref_src`. Trier les paramètres restants. Cette URL nettoyée est la colonne `url`.
3. Clé de dédoublonnage : hôte en minuscules sans préfixe `www.`, port retiré s'il est par défaut, chemin sans barre finale (hors racine), paramètres triés. Le schéma n'en fait pas partie.
4. `id` : SHA-256 de la clé, 16 premiers octets encodés en base64url (22 caractères).

L'insertion fait `INSERT ... ON CONFLICT (id) DO NOTHING` : la première source collectée est retenue et le doublon est ignoré entièrement (ART-03). L'identifiant ne dépend que de l'URL, il survit donc au vidage de la base (ART-04).

## Contrat d'API

Même origine que la SPA, pas de CORS. Réponses JSON, `Cache-Control: no-store`. Toute entrée est validée par les schémas de `shared/validation/api.ts`. Erreurs :

```json
{ "error": { "code": "invalid_request", "message": "..." } }
```

| Statut | `code`              | Cas                                                               |
| ------ | ------------------- | ----------------------------------------------------------------- |
| 400    | `invalid_request`   | Corps ou paramètres invalides.                                    |
| 400    | `invalid_cursor`    | Curseur illisible ; le client démarre une nouvelle session.       |
| 413    | `payload_too_large` | Corps de plus de 128 Kio.                                         |
| 429    | `rate_limited`      | Limite de débit atteinte, avec en-tête `Retry-After` en secondes. |
| 500    | `internal_error`    |                                                                   |
| 503    | `unavailable`       | Base injoignable.                                                 |

Objet article renvoyé par l'API (`ArticleDto`) :

```json
{
  "id": "q3Xk2v8mHn1pW0aZbC4dEf",
  "url": "https://example.org/post",
  "discussionUrl": "https://news.ycombinator.com/item?id=1",
  "sourceId": "hacker-news",
  "title": "...",
  "excerpt": "... ou null",
  "publishedAt": "2026-12-09T08:00:00.000Z"
}
```

### `POST /api/feed`

POST et non GET : le corps porte la liste des articles vus, trop longue pour une URL, et la réponse n'est jamais cacheable.

```json
{
  "session": { "seed": "base64url, 16 octets", "asOf": "2026-12-09T10:00:00.000Z ou null" },
  "cursor": "opaque ou null",
  "preferences": {
    "disabledSources": ["the-verge"],
    "disabledLanguages": ["en"],
    "disabledThemes": ["news"],
    "excludedKeywords": ["crypto"]
  },
  "exclude": ["<id d'article>"]
}
```

| Champ           | Règle                                                                                                                                                                                                                                                        |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `session.seed`  | Généré par le client au démarrage de la session (FEED-01), 16 octets aléatoires.                                                                                                                                                                             |
| `session.asOf`  | `null` à la première requête de la session : le serveur fixe l'instant de référence à `now()` et le renvoie ; le client le renvoie ensuite tel quel.                                                                                                         |
| `cursor`        | `null` pour la première page.                                                                                                                                                                                                                                |
| `preferences.*` | Listes de désactivation (PREF-02 à PREF-05). Identifiants inconnus du serveur ignorés : le client peut avoir une version du catalogue différente pendant un déploiement. 100 entrées au plus par liste, mots-clés limités à 50 entrées de 1 à 50 caractères. |
| `exclude`       | Identifiants des articles vus dont la date de publication est dans la fenêtre récente, 3 000 au plus (les plus récents).                                                                                                                                     |

Réponse : `{ "asOf": "...", "articles": [ArticleDto], "nextCursor": "opaque ou null" }`. Une page contient 50 articles ; une page incomplète avec `nextCursor` à `null` signifie que les deux phases sont épuisées (FEED-12).

### `GET /api/search`

| Paramètre  | Règle                                             |
| ---------- | ------------------------------------------------- |
| `q`        | 2 à 200 caractères, syntaxe SEARCH-02.            |
| `sources`  | Optionnel, identifiants séparés par des virgules. |
| `language` | Optionnel, `fr` ou `en`.                          |
| `themes`   | Optionnel, identifiants séparés par des virgules. |
| `page`     | 1 à 25, défaut 1.                                 |

Réponse : `{ "articles": [ArticleDto], "page": 1, "hasMore": true }`, 20 articles par page. Aucune préférence n'est transmise (SEARCH-05).

### `GET /api/health`

`200 { "status": "ok" }` si la base répond, `503` sinon. Utilisé par le healthcheck Docker, exempt de limitation de débit.

### Limitation de débit

Middleware Nitro, fenêtre fixe d'une minute par adresse IP, compteurs en mémoire (une seule instance de `app`) : 60 requêtes pour `/api/feed`, 30 pour `/api/search` (NFR-01). L'adresse IP est la dernière entrée de `X-Forwarded-For`, celle qu'ajoute Apache ; les entrées précédentes sont fournies par le client et ignorées. Ce choix n'est sûr que parce que le port de `app` n'écoute que sur `127.0.0.1` (voir [deployment.md](deployment.md)). Un démarrage de session consomme 4 requêtes (200 articles par pages de 50).

## Algorithme du fil

### Ensemble éligible

Pour une requête donnée, un article est éligible si :

- `collected_at <= asOf` (FEED-03) ;
- `source_id` appartient aux sources visibles, calculées par `shared/catalog/visibility.ts` à partir du catalogue et des préférences (PREF-06) ; une source retirée du catalogue n'est jamais visible (SRC-06) ;
- aucun mot-clé exclu ne correspond à `match_text` ;
- `id` n'est pas dans `exclude`.

### Phase 1 : fenêtre récente, mélange pondéré

Articles éligibles avec `published_at > asOf - 72 h`, triés par une clé de tirage pondéré (méthode Efraimidis–Spirakis) :

- `u` : valeur uniforme dans ]0, 1[ dérivée de `md5(seed || id)`, déterministe pour une session ;
- `age_h` : `(asOf - published_at)` en heures, borné à 0 ;
- poids `w = 2^(-age_h / 24)`, soit une demi-vie de 24 heures (FEED-04) ;
- clé `ln(u) / w`, triée décroissante, `id` croissant en départage.

La clé ne dépend que de `seed`, `asOf` et de l'article : l'ordre est stable entre les pages d'une session et ne dépend pas des préférences, ce qui permet de les changer en cours de session sans invalider le curseur (FEED-15). La fenêtre contient de l'ordre d'un millier d'articles : la clé est calculée à chaque requête, sans index dédié.

### Phase 2 : antéchronologique

Articles éligibles avec `published_at <= asOf - 72 h`, triés par `published_at DESC, id DESC`. Une page qui épuise la phase 1 est complétée avec la phase 2 dans la même réponse.

### Curseur

Pagination par clé (keyset), jamais par décalage : un article collecté ou purgé entre deux pages ne provoque ni doublon ni saut. Le curseur est du JSON encodé en base64url, validé par Zod à la réception :

- phase 1 : `{ "v": 1, "phase": 1, "key": <nombre>, "id": "<id>" }` ;
- phase 2 : `{ "v": 1, "phase": 2, "publishedAt": "<ISO>", "id": "<id>" }`.

### Exclusion des articles vus

- Phase 1 : exclusion côté serveur, par `exclude`. La liste est bornée par la fenêtre, et la réserve se remplit ainsi d'articles non vus en 4 requêtes.
- Phase 2 : filtrage côté client. La densité d'articles vus y est faible ; une page entièrement filtrée déclenche la page suivante.
- Le client filtre aussi la réserve à chaque article vu ailleurs (recherche, historique, favoris).

### Mots-clés exclus

`shared/text/normalize.ts` produit la forme de comparaison : décomposition NFD, suppression des diacritiques, minuscules, espaces compactés. Elle sert à `match_text` (calculé à l'insertion), aux mots-clés côté serveur et au filtrage de la réserve côté client. Un mot-clé correspond s'il est entouré de début ou fin de texte, ou d'un caractère qui n'est ni lettre ni chiffre (PREF-05). En SQL : `match_text ~ ('(^|[^[:alnum:]])' || <mot-clé échappé> || '($|[^[:alnum:]])')`. Un test vérifie que les implémentations SQL et TypeScript donnent les mêmes résultats sur un jeu de cas commun.

## Recherche

- `search_vector` est calculé à l'insertion : `setweight(to_tsvector(cfg, unaccent(title)), 'A') || setweight(to_tsvector(cfg, unaccent(coalesce(excerpt, ''))), 'B')`, avec `cfg` à `french` ou `english` selon `language`. C'est une colonne ordinaire et non générée, car `unaccent` n'est pas `IMMUTABLE`. Un changement de cette formule impose une migration qui recalcule la colonne.
- Requête : `websearch_to_tsquery('french', unaccent(q)) || websearch_to_tsquery('english', unaccent(q))`. La langue de la requête est inconnue ; l'union des deux analyses trouve les articles de chaque langue avec leur propre racinisation.
- Tri : `ts_rank_cd(search_vector, query) DESC, published_at DESC, id DESC`. Pagination par décalage, bornée à 25 pages : l'ordre par pertinence ne se prête pas au keyset et la profondeur est limitée.
- Filtres : `source_id = ANY(...)`, `language = ...`, et thèmes traduits en liste de sources via le catalogue. Seules les sources du catalogue sont interrogées (SRC-06).

## Agrégateur

### Exécution

- Processus : `node dist/aggregator.mjs` en production, `tsx watch server/aggregator/main.ts` en développement. L'option `--once` exécute une collecte et termine.
- Planification croner, protégée contre le chevauchement : collecte `0 * * * *` (UTC) et au démarrage (AGG-01) ; purge `0 3 * * *` (Europe/Paris) : `DELETE FROM articles WHERE published_at < now() - interval '90 days'` (AGG-03).
- Une seule instance tourne. Monter le service à plusieurs répliques dupliquerait les collectes.

### Collecte d'une source

1. Une source est due si `next_allowed_at` est nul ou passé.
2. Quatre sources au plus en parallèle, jamais deux requêtes simultanées vers le même hôte.
3. Requête HTTPS uniquement, 5 redirections au plus (HTTPS uniquement), délai de 15 s, corps de 5 Mio au plus. En-têtes : `User-Agent: VeyroBot/1.0 (+<PUBLIC_URL>)`, `If-None-Match` et `If-Modified-Since` depuis `source_states`.
4. Réponse :

| Réponse                                     | Effet                                                                                                           |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| 200                                         | Analyse, insertion, `consecutive_failures = 0`, `next_allowed_at = now + intervalle minimal`.                   |
| 304                                         | Rien de nouveau ; même mise à jour qu'un succès.                                                                |
| 429 ou 503 avec `Retry-After`               | `next_allowed_at = now + Retry-After`, plafonné à 24 h.                                                         |
| Autre erreur, délai dépassé, corps invalide | `consecutive_failures + 1`, `next_allowed_at = now + min(intervalle × 2^échecs, 24 h)`, `last_error` renseigné. |

5. Analyse : XML par fast-xml-parser puis schémas Zod RSS 2.0 / Atom 1.0 (`server/validation/feeds.ts`) ; API JSON par leurs schémas Zod (`server/validation/apis.ts`). Un élément invalide est ignoré et compté ; il ne fait pas échouer la source.
6. Normalisation : titre et extrait débarrassés des balises, entités décodées, espaces compactés ; extrait coupé à 500 caractères au dernier mot entier, suivi de « … » ; date bornée (ART-02) ; URLs normalisées (identité des articles).
7. Insertion par source dans une transaction, `ON CONFLICT (id) DO NOTHING`.
8. Journal : une ligne JSON par source, `{ level, msg, sourceId, status, fetched, inserted, skipped, durationMs }`, sur la sortie standard.

### Registre de collecte

Intervalle minimal de 60 minutes pour toutes les sources : aucune ne publie de limite plus contraignante pour un usage horaire. Hacker News via Algolia documente 10 000 requêtes par heure et par IP.

| Source                  | Endpoint                                                                                                                    | Adaptateur   | Filtre et correspondances                                                                                                                                       |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------- | ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hacker-news`           | `https://hn.algolia.com/api/v1/search_by_date?tags=story&numericFilters=points>=250,created_at_i>{now-72h}&hitsPerPage=100` | `hn-algolia` | `url` : `hit.url`, à défaut la page de l'item. `discussionUrl` : page de l'item si `hit.url` existe. Extrait : `story_text` en texte brut. Date : `created_at`. |
| `lobsters`              | `https://lobste.rs/hottest.json`                                                                                            | `lobsters`   | `url` : `url`, à défaut `comments_url`. `discussionUrl` : `comments_url` si `url` existe. Extrait : `description`. Date : `created_at`.                         |
| `dev-community`         | `https://dev.to/api/articles?top=3&per_page=100`                                                                            | `forem`      | `public_reactions_count >= 50`, filtré par Veyro. Extrait : `description`. Date : `published_timestamp`.                                                        |
| `journal-du-hacker`     | `https://www.journalduhacker.net/rss`                                                                                       | `rss`        | `<link>` : article externe ; `<comments>` : discussion.                                                                                                         |
| `ars-technica`          | `https://feeds.arstechnica.com/arstechnica/technology-lab`                                                                  | `rss`        |                                                                                                                                                                 |
| `the-register`          | `https://www.theregister.com/headlines.atom`                                                                                | `rss`        | Sert du RSS 2.0 malgré l'extension.                                                                                                                             |
| `techcrunch`            | `https://techcrunch.com/feed/`                                                                                              | `rss`        |                                                                                                                                                                 |
| `the-verge`             | `https://www.theverge.com/rss/index.xml`                                                                                    | `atom`       | Sert de l'Atom malgré le chemin.                                                                                                                                |
| `le-monde-informatique` | `https://www.lemondeinformatique.fr/flux-rss/thematique/toutes-les-actualites/rss.xml`                                      | `rss`        |                                                                                                                                                                 |
| `zdnet-fr`              | `https://www.zdnet.fr/feeds/rss/actualites/`                                                                                | `rss`        |                                                                                                                                                                 |
| `linuxfr`               | `https://linuxfr.org/news.atom`                                                                                             | `atom`       |                                                                                                                                                                 |
| `cert-fr`               | `https://www.cert.ssi.gouv.fr/feed/`                                                                                        | `rss`        |                                                                                                                                                                 |
| `krebs-on-security`     | `https://krebsonsecurity.com/feed/`                                                                                         | `rss`        |                                                                                                                                                                 |
| `simon-willison`        | `https://simonwillison.net/atom/everything/`                                                                                | `atom`       |                                                                                                                                                                 |
| `github-blog`           | `https://github.blog/feed/`                                                                                                 | `rss`        |                                                                                                                                                                 |
| `infoq`                 | `https://feed.infoq.com/`                                                                                                   | `rss`        |                                                                                                                                                                 |
| `korben`                | `https://korben.info/feed`                                                                                                  | `rss`        |                                                                                                                                                                 |
| `developpez`            | `https://www.developpez.com/index/rss`                                                                                      | `rss`        |                                                                                                                                                                 |

Correspondances des adaptateurs génériques :

- `rss` : `link` ; `title` ; extrait depuis `description`, à défaut `content:encoded` tronqué ; date `pubDate`, à défaut `dc:date` ; `comments` en lien discussion.
- `atom` : `link[rel=alternate]` (à défaut le premier `link`) ; `title` ; extrait depuis `summary`, à défaut `content` tronqué ; date `published`, à défaut `updated`.

Le contenu intégral n'est jamais stocké : il ne sert qu'à produire un extrait de 500 caractères au plus quand la source ne fournit pas de résumé.

### Ajouter une source

1. Entrée dans le catalogue `shared/catalog/sources.ts` : identifiant, nom, URL racine, type d'accès, langue, thèmes.
2. Entrée dans le registre `server/sources/registry.ts` : endpoint, adaptateur, intervalle minimal, filtre.
3. Réponse réelle enregistrée dans `tests/fixtures/sources/<id>.xml|json` et test de l'adaptateur sur cette fixture.
4. Mise à jour de la section 4 des [spécifications](specifications.md) et du tableau ci-dessus.

Une source exigeant une clé d'API recevrait sa clé par une variable d'environnement de l'agrégateur ; aucune source du catalogue actuel n'en exige.

## Client

### Stockage local

| Donnée                           | Support                                         | Borne                            | Contenu                                                                                |
| -------------------------------- | ----------------------------------------------- | -------------------------------- | -------------------------------------------------------------------------------------- |
| Préférences                      | localStorage `veyro:preferences`                |                                  | `{ version: 1, disabledSources, disabledLanguages, disabledThemes, excludedKeywords }` |
| Bandeau d'installation iOS fermé | localStorage `veyro:ios-install-hint-dismissed` |                                  | booléen                                                                                |
| Langue d'interface               | cookie de @nuxtjs/i18n                          |                                  | `fr` ou `en`                                                                           |
| Session                          | IndexedDB, store `session`                      | 1 enregistrement                 | `{ seed, asOf, cursor, exhausted }`                                                    |
| Réserve                          | IndexedDB, store `queue`                        | 200 articles                     | `ArticleDto` et rang dans la session                                                   |
| Articles vus                     | IndexedDB, store `seen`                         | publiés il y a moins de 90 jours | `{ id, publishedAt, seenAt }`                                                          |
| Historique                       | IndexedDB, store `history`                      | 500 entrées                      | `ArticleSnapshot` et `viewedAt`                                                        |
| Favoris                          | IndexedDB, store `favorites`                    |                                  | `ArticleSnapshot` et `addedAt`                                                         |

- `ArticleSnapshot` est un `ArticleDto` complété du nom de la source, pour rester lisible si la source quitte le catalogue.
- Base IndexedDB `veyro`, version de schéma 1, évolutions dans le callback `upgrade` d'`idb`.
- Toute lecture passe par `app/validation/storage.ts`. Un enregistrement invalide est écarté et signalé par `console.warn` ; des préférences invalides sont remplacées par les valeurs par défaut, avec le même signalement.
- `navigator.storage.persist()` est appelé au premier favori (FAV-06).

### Format d'export des favoris

```json
{
  "format": "veyro-favorites",
  "version": 1,
  "exportedAt": "2026-12-09T10:00:00.000Z",
  "favorites": [
    {
      "id": "q3Xk2v8mHn1pW0aZbC4dEf",
      "url": "https://example.org/post",
      "discussionUrl": null,
      "sourceId": "lobsters",
      "sourceName": "Lobsters",
      "title": "...",
      "excerpt": null,
      "publishedAt": "2026-12-08T08:00:00.000Z",
      "addedAt": "2026-12-09T09:00:00.000Z"
    }
  ]
}
```

L'import valide le fichier entier avec Zod avant toute écriture (FAV-05).

### Cycle de vie du fil

- Lancement à froid = chargement du document JavaScript. Au démarrage, si le réseau répond, une session démarre : nouveau `seed`, réserve vidée, première page demandée, premier article affiché, puis réserve complétée par pages de 50 en arrière-plan. Si la première requête échoue pour cause réseau, le fil bascule sur la réserve existante (FEED-02).
- La réserve est rechargée dès qu'elle descend sous 100 articles non vus, tant que `nextCursor` n'est pas nul.
- Article vu : minuterie de 2 000 ms sur l'article courant, suspendue par `visibilitychange` (FEED-08). À l'échéance : écriture dans `seen` et `history`, retrait du store `queue`. L'article reste dans la liste en mémoire de la session pour le retour en arrière.
- Changement de préférences : la réserve est filtrée avec les fonctions de `shared/catalog/visibility.ts` et `shared/text/` ; les pages suivantes partent avec les nouvelles préférences et le même curseur.
- Rendu : conteneur à défilement vertical avec accrochage CSS (`scroll-snap-type: y mandatory`) et `overscroll-behavior-y: contain` contre le tirer-pour-rafraîchir (FEED-09). La molette est interceptée pour avancer d'un seul article par geste, avec anti-rebond (FEED-10). Seuls l'article courant et ses voisins immédiats sont rendus dans le DOM.
- État du fil dans un composable singleton ; pas de bibliothèque de store.

### Service worker

- Le shell SPA est prérendu au build (`nitro.prerender.routes: ['/']`) et précaché avec les assets, les messages i18n et les icônes. Les navigations retombent sur ce shell (`navigateFallback`), sauf `/api/`.
- `/api/` n'est jamais mis en cache par le service worker : les données hors ligne viennent d'IndexedDB.
- Pas de `skipWaiting` : la nouvelle version attend la fermeture de toutes les fenêtres et s'active au lancement suivant (PWA-03).
- La configuration runtime publique de Nuxt n'est pas utilisée : le client n'a besoin d'aucune valeur d'environnement, et l'image reste identique quel que soit l'environnement.

### i18n

@nuxtjs/i18n, stratégie `no_prefix`, locales `fr` et `en`, détection de la langue du navigateur au premier lancement avec repli sur `en` (PREF-08). Messages dans `i18n/locales/*.json`, chargés d'emblée vu leur taille.

## Sécurité

- Aucun HTML venant d'une source n'est rendu : interpolation texte uniquement, règle ESLint `vue/no-v-html` en erreur.
- Liens externes : `http`/`https` uniquement (vérifié à la collecte), `target="_blank"` et `rel="noopener noreferrer"`.
- En-têtes posés par Nitro sur toutes les réponses :

| En-tête                   | Valeur                                                                                                                                                                                                                                    |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Content-Security-Policy` | `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; manifest-src 'self'; worker-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'` |
| `X-Content-Type-Options`  | `nosniff`                                                                                                                                                                                                                                 |
| `Referrer-Policy`         | `strict-origin-when-cross-origin`                                                                                                                                                                                                         |
| `Permissions-Policy`      | `camera=(), microphone=(), geolocation=()`                                                                                                                                                                                                |
| `X-Robots-Tag`            | `noindex, nofollow` (ABOUT-03), avec un `robots.txt` qui interdit tout                                                                                                                                                                    |

- Si le shell Nuxt contient un script inline, son empreinte SHA-256 est ajoutée à `script-src` au build. Un test Playwright échoue sur toute violation CSP signalée dans la console.
- HSTS est posé par Apache.
- Cache : assets `/_nuxt/*` versionnés en `public, max-age=31536000, immutable` ; shell, `sw.js` et manifeste en `no-cache` ; `/api` en `no-store`.
- Le corps des requêtes est limité à 128 Kio par Nitro et par Apache.
- Ni les corps de requête ni les préférences ne sont journalisés (P-02).
- PostgreSQL n'est joignable que depuis le réseau Docker du projet.

## Configuration

Les variables d'environnement sont lues une seule fois au démarrage par `server/validation/env.ts` ; une valeur manquante ou invalide arrête le processus avec un message explicite.

| Variable       | Services            | Rôle                                                                                  |
| -------------- | ------------------- | ------------------------------------------------------------------------------------- |
| `DATABASE_URL` | `app`, `aggregator` | Composée dans `docker-compose.yml` : `postgres://veyro:${DB_PASSWORD}@db:5432/veyro`. |
| `PUBLIC_URL`   | `aggregator`        | Valeur de `NUXT_PUBLIC_URL`, citée dans le `User-Agent`.                              |
| `NODE_ENV`     | tous                | `development` ou `production`, fixé par l'image.                                      |

Nitro écoute sur le port 3000 dans le conteneur ; le port hôte vient de `PORT` (voir [deployment.md](deployment.md)).

## Choix et justifications

- Une seule image pour `app` et `aggregator`, deux commandes : le code métier (base, normalisation, catalogue) est partagé sans paquet intermédiaire, et Docker Hub n'héberge qu'un dépôt.
- Migrations appliquées par `app` avant d'écouter : son healthcheck ne passe qu'une fois le schéma à jour, et `aggregator` attend ce healthcheck. Aucun service ponctuel n'est nécessaire, et un vidage du volume se répare par un simple redémarrage.
- Catalogue embarqué dans le client : la page Sources fonctionne hors ligne et aucun endpoint `/api/sources` n'existe. Le client et le serveur calculent la visibilité avec le même module.
- Identifiant dérivé de l'URL : les données utilisateur locales survivent au caractère jetable de la base.
- Pas d'image, pas de contenu intégral : CSP stricte sans domaine tiers, stockage local minimal, aucune question de reproduction de contenu.
- Limitation de débit en mémoire : une seule instance de `app` ; les compteurs se réinitialisent au redémarrage, ce qui est acceptable pour un cercle restreint.
