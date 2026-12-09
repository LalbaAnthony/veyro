# Veyro — Développement

Environnement local, conventions de code, base de données et tests. La conception est décrite dans [architecture.md](architecture.md), la production dans [deployment.md](deployment.md).

## Démarrage

Prérequis : Docker avec Compose 2.22 ou plus récent. Node 22 ou plus récent en local n'est utile qu'à l'éditeur et aux commandes lancées hors conteneur.

```bash
cp .env.example .env
docker compose --profile dev up --build --watch
```

L'app répond sur `http://localhost:<PORT>` (3000 avec `.env.example`). Pour peupler la base avec des articles factices :

```bash
docker compose --profile dev exec app-dev npm run db:seed
```

## Variables d'environnement

Un seul `.env` à la racine, ignoré par Git, copié depuis `.env.example` qui contient des valeurs de dev fonctionnelles :

| Variable          | Valeur de dev           | Rôle                                       |
| ----------------- | ----------------------- | ------------------------------------------ |
| `PORT`            | `3000`                  | Port hôte de l'app.                        |
| `DB_PASSWORD`     | `veyro`                 | Mot de passe PostgreSQL.                   |
| `NUXT_PUBLIC_URL` | `http://localhost:3000` | Cité dans le `User-Agent` de l'agrégateur. |
| `IMAGE_REGISTRY`  | `docker.io/example`     | Utilisé par les services prod uniquement.  |
| `IMAGE_TAG`       | `local`                 | Utilisé par les services prod uniquement.  |

Compose interpole tout le fichier quel que soit le profil actif : les variables des services prod doivent exister en dev. Aucune valeur n'a de repli dans les fichiers Docker (`${VAR:-...}` interdit) ; toute nouvelle variable est ajoutée à `.env.example` dans le même changement.

## Services de développement

| Service          | Image                | Commande                              | Rôle                                                                                                                  |
| ---------------- | -------------------- | ------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `app-dev`        | `Dockerfile.dev`     | migrations, puis `nuxt dev`           | SPA et API avec rechargement à chaud. Port publié : `${PORT}:3000`.                                                   |
| `aggregator-dev` | `Dockerfile.dev`     | `tsx watch server/aggregator/main.ts` | Collecte réelle des sources, au démarrage puis toutes les heures. Attend que `app-dev` soit sain (migrations faites). |
| `db`             | `postgres:18-alpine` |                                       | Partagé avec le profil prod, volume nommé `db-data`, port non publié.                                                 |

- Rechargement à chaud par `develop.watch` : `sync` de `app/`, `server/`, `shared/`, `i18n/` et `public/` vers le conteneur, `rebuild` sur `package-lock.json` et `Dockerfile.dev`. Les fichiers sont écrits dans le conteneur, ce qui donne au serveur de dev Nuxt et à `tsx watch` des événements natifs, sans scrutation sur un hôte Windows ou macOS.
- Le websocket HMR passe par le port du serveur de dev ; aucun autre port n'est publié.
- `aggregator-dev` interroge les vraies sources depuis le poste de développement, en respectant les mêmes intervalles qu'en production. Les articles factices du seeder et les articles réels coexistent dans la base de dev.
- Accès à la base : `docker compose --profile dev exec db psql -U veyro veyro`. Pour publier le port Postgres sur l'hôte, utiliser un `docker-compose.override.yml` personnel (ignoré par Git).

## Scripts npm

| Script           | Commande                                                                   | Usage                                                 |
| ---------------- | -------------------------------------------------------------------------- | ----------------------------------------------------- |
| `dev`            | `nuxt dev --host 0.0.0.0`                                                  | Serveur de dev (dans `app-dev`).                      |
| `build`          | `nuxt build && npm run build:node`                                         | Build de production complet.                          |
| `build:node`     | esbuild de `server/aggregator/main.ts` et `server/migrate.ts` vers `dist/` | Bundles autonomes, sans `node_modules` à l'exécution. |
| `typecheck`      | `nuxt typecheck`                                                           | Vérification de types (vue-tsc).                      |
| `lint`           | `eslint .`                                                                 |                                                       |
| `test`           | `vitest run`                                                               | Unitaires et intégration.                             |
| `test:e2e`       | `playwright test`                                                          | End-to-end.                                           |
| `db:generate`    | `drizzle-kit generate`                                                     | Migration SQL depuis `server/db/schema.ts`.           |
| `db:migrate`     | `tsx server/migrate.ts`                                                    | Applique les migrations.                              |
| `db:seed`        | `tsx server/db/seed.ts`                                                    | Articles factices (dev uniquement).                   |
| `aggregate`      | `tsx server/aggregator/main.ts --once`                                     | Une collecte immédiate, puis fin.                     |
| `aggregator:dev` | `tsx watch server/aggregator/main.ts`                                      | Commande de `aggregator-dev`.                         |

## Conventions TypeScript

Le projet suit le skill typescript-strict, adapté aux contraintes de Nuxt 4 :

- Racines de sources : Nuxt impose `app/` (client), `server/` (Nitro) et `shared/` (isomorphe) au lieu d'un `src/` unique. Chaque racine a ses propres `types/` et `validation/` ; c'est l'écart assumé au skill.
- Auto-imports désactivés : `imports.autoImport: false`, composants importés explicitement, `nitro.imports: false`. Tout import est écrit, ce qui rend la règle `import type` vérifiable et permet à l'agrégateur de réutiliser les modules de `server/` hors de Nitro.
- Seuls `server/api/` et `server/middleware/` importent h3 ou Nitro.
- Les options strictes du skill sont posées dans `nuxt.config.ts` via `typescript.tsConfig` (client), `typescript.sharedTsConfig` (`shared/`), `typescript.nodeTsConfig` (fichiers de configuration) et `nitro.typescript.tsConfig` (serveur). Client et `shared/` suivent la colonne « Vite app » du skill. Le serveur prend `lib: ["es2024"]` et `types: ["node"]`, avec `moduleResolution: "bundler"` car Nitro et esbuild bundlent le code serveur ; les imports relatifs n'y portent donc pas d'extension `.js`.
- `typescript` est fixé à `~6.0` : c'est la dernière version dans la plage de typescript-eslint (`<6.1.0`). Passer à TypeScript 7 attend le support de typescript-eslint.
- ESLint : configuration de `@nuxt/eslint` composée avec les règles du skill (preset `recommendedTypeChecked`, interdictions de `any`, des assertions hors `validation/`, de `!`, des `enum`, des déclarations de types hors `types/`), chemins adaptés aux trois racines et à `tests/`. `vue/no-v-html` en erreur.
- Les types des props de composants Vue sont déclarés dans `app/types/`.

### Entrées brutes

Zod est la source de vérité des formats ; les types correspondants sont déclarés dans `*/types/` par inférence, importés avec `import type`.

| Entrée                                                | Lue dans                                            |
| ----------------------------------------------------- | --------------------------------------------------- |
| Variables d'environnement                             | `server/validation/env.ts`, une fois au démarrage   |
| Flux RSS/Atom analysés                                | `server/validation/feeds.ts`                        |
| Réponses des API de sources                           | `server/validation/apis.ts`                         |
| Corps et paramètres des requêtes API                  | `shared/validation/api.ts`, appelé par les handlers |
| Réponses de l'API côté client                         | `shared/validation/api.ts`, appelé par le client    |
| Curseur du fil                                        | `shared/validation/api.ts`                          |
| localStorage, IndexedDB, fichier d'import des favoris | `app/validation/storage.ts`                         |
| Résultats SQL bruts (`sql` hors schéma Drizzle)       | `server/validation/rows.ts`                         |

Les lignes lues par les requêtes typées de Drizzle ne sont pas des entrées brutes.

## Base de données

- Schéma : `server/db/schema.ts`. Toute modification passe par `npm run db:generate`, qui écrit une migration SQL dans `server/db/migrations/` ; la migration est commitée avec le changement de schéma. La première migration crée l'extension `unaccent`.
- Les migrations sont appliquées au démarrage de `app-dev` et de `app-prod`, avant l'écoute HTTP. Elles vont uniquement vers l'avant.
- Réinitialiser la base de dev : `docker compose --profile dev down -v`, qui supprime le volume `db-data`, puis redémarrer. Cette commande ne vise que la base locale de dev ; la procédure de production est dans [deployment.md](deployment.md).

### Seeder

`npm run db:seed` :

- refuse de s'exécuter si `NODE_ENV` vaut `production` ; de plus, ni `tsx` ni `@faker-js/faker` ne sont présents dans l'image de production ;
- vide la table `articles`, puis insère 600 articles répartis sur les 18 sources du catalogue ;
- dates de publication réparties sur 90 jours, dont environ 40 % dans les 72 dernières heures, pour exercer les deux phases du fil ;
- texte en français ou en anglais selon la langue de la source ;
- URLs `https://example.com/<sourceId>/<slug>`, liens discussion sur les sources agrégatrices ;
- passe par la même fonction d'insertion que l'agrégateur, donc mêmes normalisation, identifiants et `search_vector`.

## Tests

### Vitest

| Projet        | Dossier              | Environnement               | Contenu                                                                                                                                       |
| ------------- | -------------------- | --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `unit`        | `tests/unit/`        | Node                        | Logique pure : normalisation d'URL et d'identifiant, normalisation de texte, mots-clés, visibilité, adaptateurs sur fixtures, clé de mélange. |
| `integration` | `tests/integration/` | Node, vraie base PostgreSQL | Requêtes du fil et de la recherche, handlers d'API, insertion et purge.                                                                       |
| `app`         | `tests/app/`         | happy-dom, fake-indexeddb   | Composables du fil, stockage local, import et export des favoris.                                                                             |

- Les fixtures `tests/fixtures/sources/<id>.xml|json` sont des réponses réelles enregistrées, une par source.
- Les tests d'intégration s'exécutent dans `app-dev` (`docker compose --profile dev exec app-dev npm test`) ou en CI contre un conteneur PostgreSQL de service.
- Cas obligatoires : aucun doublon ni saut entre les pages d'une session ; transition de phase dans une même page ; stabilité de l'ordre pour un même `seed` et `asOf` ; exclusion par `exclude` ; articles collectés après `asOf` absents ; parité SQL / TypeScript des mots-clés ; identifiant identique pour les variantes d'une même URL ; tri et filtres de la recherche ; enregistrements locaux corrompus écartés ; import de favoris fusionné sans doublon et fichier invalide refusé sans écriture.
- Les titres `describe` et `it` citent les identifiants d'exigences (`it('never repeats an article across pages (FEED-04)')`).

### Playwright

| Projet    | Appareil émulé                                  |
| --------- | ----------------------------------------------- |
| `android` | Chromium, Pixel 7                               |
| `ios`     | WebKit, iPhone 15 (approximation de Safari iOS) |
| `desktop` | Chromium, desktop                               |

Scénarios : swipe suivant et précédent ; article vu après 2 secondes et présent dans l'historique ; lecture de la réserve hors ligne ; écran de fin et Rafraîchir ; message « connexion requise » de la recherche hors ligne ; export puis import des favoris ; repli du partage par copie ; changement de langue d'interface ; navigation clavier et molette sur desktop ; aucune violation CSP dans la console.

L'environnement E2E est l'app de production (`npm run build`, puis `node .output/server/index.mjs`) contre une base migrée et peuplée par le seeder.

## Git

- `main` est la production : tout push sur `main` est déployé, et le dernier commit de `main` est reconstruit et redéployé le 1er de chaque mois ([redéploiement mensuel](deployment.md#redéploiement-mensuel)). `develop` est la branche d'intégration.
- Les branches de travail partent de `develop`, nommées `<type>/<description>`, et y reviennent par pull request. Une mise en production est une pull request de `develop` vers `main`.
- Messages de commit au format Conventional Commits.
- `main` et `develop` sont protégées : pull request obligatoire, contrôles du workflow `checks` requis.
