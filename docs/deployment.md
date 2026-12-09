# Veyro — Déploiement et exploitation

Production sur un VPS unique : Docker Compose pour les services, Apache sur l'hôte en frontal. Il n'y a pas d'environnement intermédiaire : `develop` est validée par la CI, `main` est déployée. La conception est décrite dans [architecture.md](architecture.md), l'environnement local dans [development.md](development.md).

## Image

- Une seule image, publique sur Docker Hub : `docker.io/<DOCKERHUB_USERNAME>/veyro-app:<sha>-<run_id>`, plateforme `linux/amd64`. Le tag associe le SHA complet du commit et l'identifiant du run GitHub Actions qui l'a construite : un même commit reconstruit par le redéploiement mensuel reçoit un nouveau tag, et un tag publié n'est jamais réécrit. Aucun tag `latest`.
- Chaque build tire à nouveau l'image de base (`build --pull`) : `node:26-alpine` suit les correctifs de Node 26 et d'Alpine.
- `Dockerfile.prod`, multi-étapes : installation des dépendances (`npm ci`, cache BuildKit), build (`npm run build`), puis étape d'exécution sur `node:26-alpine` qui ne contient que `.output/` (Nitro, dépendances serveur incluses), `dist/aggregator.mjs`, `dist/migrate.mjs` et `server/db/migrations/`. Aucun `node_modules` à l'exécution, utilisateur non root `node`, `NODE_ENV=production`.
- L'image ne contient aucun secret et aucune valeur propre à l'environnement : elle peut être publique.

## Services de production

`docker-compose.yml`, profil `prod` :

| Service           | Commande                                                      | Ports                    | Dépend de                               | Healthcheck                                          |
| ----------------- | ------------------------------------------------------------- | ------------------------ | --------------------------------------- | ---------------------------------------------------- |
| `app-prod`        | `node dist/migrate.mjs`, puis `node .output/server/index.mjs` | `127.0.0.1:${PORT}:3000` | `db` sain                               | `wget -q --spider http://127.0.0.1:3000/api/health`  |
| `aggregator-prod` | `node dist/aggregator.mjs`                                    | aucun                    | `app-prod` sain (migrations appliquées) | aucun : il ne sert pas de trafic et rien n'en dépend |
| `db`              | image `postgres:18-alpine`                                    | aucun                    |                                         | `pg_isready`                                         |

- Tous les services : `restart: unless-stopped` ; `init: true` pour `app-prod` et `aggregator-prod`.
- `app-prod` n'écoute que sur `127.0.0.1` : Docker publie ses ports en contournant le pare-feu de l'hôte (UFW), une publication sur toutes les interfaces exposerait l'app sans TLS et permettrait de falsifier `X-Forwarded-For`, donc de contourner la limitation de débit.
- Volume nommé `db-data` pour PostgreSQL ; utilisateur et base `veyro` codés en dur dans le Compose, mot de passe depuis `${DB_PASSWORD}`.
- Journaux Docker en `json-file` avec rotation (`max-size: 10m`, `max-file: 3`) sur les trois services, sinon ils croissent sans limite sur le disque du VPS.

## Fichier `.env` de production

Écrit par la CI à chaque déploiement dans `DEPLOY_PATH`, droits `600`. Il n'est jamais édité à la main : une modification passe par les secrets GitHub et un déploiement.

| Variable          | Source                                     | Rôle                                                          |
| ----------------- | ------------------------------------------ | ------------------------------------------------------------- |
| `PORT`            | secret `PORT`                              | Port loopback de `app-prod`, cible du proxy Apache.           |
| `DB_PASSWORD`     | secret `DB_PASSWORD`                       | Mot de passe PostgreSQL.                                      |
| `NUXT_PUBLIC_URL` | secret `NUXT_PUBLIC_URL`                   | URL publique, transmise à l'agrégateur pour son `User-Agent`. |
| `IMAGE_REGISTRY`  | `docker.io/` + secret `DOCKERHUB_USERNAME` |                                                               |
| `IMAGE_TAG`       | `<sha>-<run_id>` du build déployé          |                                                               |

- `DB_PASSWORD` ne contient que des caractères `[A-Za-z0-9]` (par exemple `openssl rand -hex 32`) : il est inséré tel quel dans `DATABASE_URL`, où un caractère spécial casserait l'URL.
- Changer `DB_PASSWORD` ne change pas le mot de passe d'une base existante : PostgreSQL ne lit `POSTGRES_PASSWORD` qu'à l'initialisation du volume. Pour le changer, soit `ALTER USER veyro PASSWORD '...'` dans le conteneur `db` avant le déploiement, soit vidage de la base (section Exploitation).

## Secrets GitHub

Tous définis comme secrets du dépôt.

| Secret               | Usage                                                                                                                               | Format                                                                                                                 |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `GITHUB_TOKEN`       | Fourni automatiquement par GitHub Actions, rien à créer. Permissions déclarées dans chaque workflow (`contents: read`).             |                                                                                                                        |
| `DOCKERHUB_USERNAME` | Connexion Docker Hub, préfixe de l'image.                                                                                           | Nom d'utilisateur.                                                                                                     |
| `DOCKERHUB_TOKEN`    | Connexion Docker Hub pour le push.                                                                                                  | Jeton d'accès personnel Docker Hub en lecture-écriture, jamais le mot de passe du compte.                              |
| `SSH_HOST`           | Hôte du VPS.                                                                                                                        | Nom ou IP.                                                                                                             |
| `SSH_PORT`           | Port SSH du VPS.                                                                                                                    | Entier.                                                                                                                |
| `SSH_USER`           | Utilisateur de déploiement.                                                                                                         | Utilisateur dédié, membre du groupe `docker`.                                                                          |
| `SSH_PRIVATE_KEY`    | Clé de déploiement.                                                                                                                 | Clé ed25519 dédiée, sans phrase de passe, dont la clé publique est la seule autorisée pour `SSH_USER`.                 |
| `SSH_KNOWN_HOSTS`    | Vérification de l'empreinte du VPS. Sans lui, la CI devrait désactiver la vérification de clé d'hôte et accepter un serveur usurpé. | Sortie de `ssh-keyscan -p <SSH_PORT> <SSH_HOST>`, comparée à l'empreinte affichée sur le VPS avant d'être enregistrée. |
| `PORT`               | `.env` de production.                                                                                                               | Entier, port libre sur l'hôte. Doit être identique à celui de `apache.conf`.                                           |
| `NUXT_PUBLIC_URL`    | `.env` de production.                                                                                                               | `https://veyro.example.fr`, sans barre finale.                                                                         |
| `DB_PASSWORD`        | `.env` de production.                                                                                                               | 64 caractères hexadécimaux.                                                                                            |
| `DEPLOY_PATH`        | Répertoire du VPS qui reçoit `docker-compose.yml` et `.env`.                                                                        | Chemin absolu, par exemple `/opt/veyro`, appartenant à `SSH_USER`.                                                     |

Tous ces secrets sont masqués dans les journaux d'Actions, y compris les valeurs non sensibles comme `PORT` ou `NUXT_PUBLIC_URL`.

## Workflows

Conventions du skill github-actions : fichiers `*.flow.yml` (déclenchés par des événements) et `*.inc.yml` (réutilisables, `workflow_call` uniquement), dans `.github/workflows/`.

| Fichier            | Déclencheur                                                                                                                     | Contenu                                                                                                                                                                                                                                                                                                              |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `checks.inc.yml`   | `workflow_call`, entrée `docker-build` (booléen, défaut `true`)                                                                 | Jobs `audit` (`npm audit --audit-level=critical`), `lint` (ESLint, `nuxt typecheck`), `test` (Vitest, service `postgres:18-alpine`), `e2e` (build de production, migrations, seeder, Playwright Chromium et WebKit), `image` (build de `Dockerfile.prod` sans push, si `docker-build`).                              |
| `checks.flow.yml`  | `pull_request` vers `develop` et `main`, `push` sur `develop`                                                                   | Inclut `checks.inc.yml`. Concurrence par branche, `cancel-in-progress: true`.                                                                                                                                                                                                                                        |
| `publish.inc.yml`  | `workflow_call`, entrée `image-tag`, secrets `DOCKERHUB_USERNAME`, `DOCKERHUB_TOKEN`                                            | Connexion Docker Hub, `docker compose --env-file .env.example --profile prod build --pull app-prod` puis `push app-prod`, avec `IMAGE_REGISTRY` et `IMAGE_TAG` fournis par l'environnement du job (prioritaires sur le fichier).                                                                                     |
| `deploy.inc.yml`   | `workflow_call`, entrée `image-tag`, secrets SSH, `PORT`, `NUXT_PUBLIC_URL`, `DB_PASSWORD`, `DEPLOY_PATH`, `DOCKERHUB_USERNAME` | Clé et `known_hosts` écrits sur le runner, `docker-compose.yml` copié par `scp`, `.env` écrit par `ssh` (`umask 077`), puis sur le VPS : `docker compose --profile prod pull`, `docker compose --profile prod up -d --remove-orphans --wait`, `docker image prune -f`.                                               |
| `release.flow.yml` | `push` sur `main` ; `schedule` le 1er de chaque mois à 04:17 UTC (`17 4 1 * *`) ; `workflow_dispatch`                           | Job `guard` qui échoue si `github.ref` n'est pas `refs/heads/main`, puis `checks.inc.yml` (`docker-build: false`), `publish.inc.yml` et `deploy.inc.yml`, avec `image-tag: ${{ github.sha }}-${{ github.run_id }}`. Concurrence `release`, `cancel-in-progress: false` : deux déploiements ne se chevauchent jamais. |

- `checks.inc.yml` est inclus par deux flows ; `publish` et `deploy` sont des étapes standard isolées derrière une interface d'entrées et de secrets.
- `publish` dépend de tous les jobs de `checks.inc.yml` : un seul en échec, `audit` compris, bloque la publication et donc le déploiement. Sur une pull request, le même échec bloque la fusion via les contrôles requis.
- `--wait` fait échouer le job si un service n'atteint pas l'état sain : un déploiement cassé apparaît en rouge dans Actions.
- SSH et SCP sont appelés directement sur le runner, sans action tierce. Les actions Docker officielles (`docker/login-action`, `docker/setup-buildx-action`) sont épinglées par SHA de commit.
- `actionlint` est lancé sur `.github/workflows/` quand le dossier change.

### Audit des dépendances

- Le job `audit` exécute `npm audit --audit-level=critical` sur tout le lockfile, dépendances de dev comprises : les outils de build et de test s'exécutent en CI et dans l'étape de build de l'image. Il échoue dès qu'une vulnérabilité de gravité critique est connue ; les gravités inférieures sont affichées sans bloquer.
- L'audit lit la base d'avis du registre npm au moment du run : un contrôle peut passer au rouge sans aucun changement de code, sur une pull request comme sur le redéploiement mensuel.
- npm audit n'a pas de liste d'exceptions. Une vulnérabilité critique sans correctif se traite par la mise à jour ou le retrait de la dépendance, par un `overrides` dans `package.json` vers une version saine, ou par une modification explicite du seuil dans `checks.inc.yml`.
- Une indisponibilité du service d'audit du registre fait échouer le job et bloque le déploiement ; il suffit de relancer le job.

### Redéploiement mensuel

- Le 1er de chaque mois à 04:17 UTC, `release.flow.yml` exécute sur le dernier commit de `main` exactement la chaîne d'un push : contrôles (audit compris), publication, déploiement.
- Objectif : appliquer les correctifs des images de base sans changement de code. L'image de l'app est reconstruite sur la dernière `node:26-alpine` (`build --pull`) ; sur le VPS, `docker compose --profile prod pull` récupère la dernière `postgres:18-alpine` et `up -d` recrée `db` si elle a changé. Les versions correctives de PostgreSQL 18 sont compatibles avec le volume existant.
- Les dépendances npm ne changent pas : `npm ci` installe le `package-lock.json` commité. Les mettre à jour reste un changement de code.
- Le redéploiement recrée les conteneurs dont l'image a changé : l'API est indisponible quelques secondes, pendant lesquelles la PWA continue sur sa réserve (FEED-16).
- Une vulnérabilité critique sans correctif bloque aussi ce run, donc les correctifs des images de base, jusqu'à ce que l'audit repasse.
- GitHub n'exécute `schedule` que sur la branche par défaut du dépôt, qui doit rester `main`. Si elle change, le job `guard` fait échouer le run au lieu de déployer une autre branche.
- GitHub envoie l'échec d'un run planifié à la personne qui a modifié en dernier la ligne `cron` du workflow, pas à toute l'équipe.
- La minute 17 évite le début d'heure, où GitHub retarde voire abandonne des runs planifiés sous forte charge.
- Si le dépôt est public, GitHub désactive les workflows planifiés après 60 jours sans activité sur le dépôt : le redéploiement mensuel s'arrête jusqu'à sa réactivation dans l'onglet Actions.
- `workflow_dispatch` lance la même chaîne à la main sur `main`, par exemple pour appliquer sans attendre le correctif d'une image de base.

## Prérequis sur le VPS

- Docker Engine et Compose 2.22 ou plus récent.
- `SSH_USER` dédié au déploiement, authentification par clé uniquement, membre du groupe `docker`. Ce groupe équivaut à un accès root sur l'hôte : la clé de déploiement doit être traitée comme telle.
- `DEPLOY_PATH` créé et appartenant à `SSH_USER`.
- Apache 2.4 avec `mod_ssl`, `mod_proxy`, `mod_proxy_http`, `mod_headers` ; certificat TLS déjà géré sur l'hôte.
- Sortie HTTPS autorisée vers Docker Hub et vers les sources.

## Apache

- `apache.conf`, à la racine du dépôt, est la copie versionnée du virtual host de production. La CI ne le déploie jamais. Toute modification est appliquée à la main sur le VPS (`apachectl configtest`, puis rechargement) et reportée dans le dépôt dans la même pull request, pour que les deux restent identiques.
- Le port du proxy y est écrit en dur : il doit valoir le secret `PORT`. Changer l'un impose de changer l'autre.
- Apache ne porte que le TLS, la redirection HTTP vers HTTPS, HSTS, la limite de taille de requête et le proxy. Les autres en-têtes de sécurité et de cache sont posés par l'app (voir [architecture.md](architecture.md#sécurité)).
- `mod_proxy_http` ajoute l'IP du client en dernière position de `X-Forwarded-For`, que l'app utilise pour la limitation de débit.

Contenu attendu, à remplacer par la copie réelle du serveur :

```apache
<VirtualHost *:80>
    ServerName veyro.example.fr
    Redirect permanent / https://veyro.example.fr/
</VirtualHost>

<VirtualHost *:443>
    ServerName veyro.example.fr

    SSLEngine on
    SSLCertificateFile    /etc/letsencrypt/live/veyro.example.fr/fullchain.pem
    SSLCertificateKeyFile /etc/letsencrypt/live/veyro.example.fr/privkey.pem

    Header always set Strict-Transport-Security "max-age=31536000"
    LimitRequestBody 131072

    ProxyPreserveHost On
    ProxyTimeout 30
    RequestHeader set X-Forwarded-Proto "https"
    ProxyPass        / http://127.0.0.1:3000/
    ProxyPassReverse / http://127.0.0.1:3000/

    ErrorLog  ${APACHE_LOG_DIR}/veyro-error.log
    CustomLog ${APACHE_LOG_DIR}/veyro-access.log combined
</VirtualHost>
```

## Premier déploiement

1. Enregistrement DNS du sous-domaine vers le VPS ; certificat TLS émis par l'outillage existant de l'hôte.
2. Virtual host installé depuis `apache.conf`, `apachectl configtest`, rechargement d'Apache.
3. Utilisateur de déploiement, clé publique autorisée, `DEPLOY_PATH` créé.
4. Secrets GitHub créés (tableau ci-dessus).
5. Push sur `main` : le workflow `release` teste, publie et déploie.
6. Vérification : `docker compose --profile prod ps` dans `DEPLOY_PATH`, tous les services `running`, `app-prod` et `db` `healthy` ; les journaux de `aggregator-prod` montrent la première collecte.

## Retour arrière

- Méthode normale : `git revert` du commit fautif sur `main`. Le push déclenche un déploiement ordinaire.
- Les migrations vont uniquement vers l'avant. Redéployer une image antérieure à une migration peut échouer sur le nouveau schéma ; dans ce cas, le revert doit inclure une migration inverse, ou la base est vidée (la base est jetable, avec les conséquences de AGG-06).

## Exploitation

- Journaux : `docker compose --profile prod logs -f app-prod aggregator-prod` dans `DEPLOY_PATH`. L'agrégateur écrit une ligne JSON par source et par collecte.
- Supervision : journaux uniquement, sans alerte. Une source en échec ou un agrégateur arrêté passe inaperçu tant que personne ne consulte les journaux ; c'est une limite acceptée.
- Collecte immédiate : `docker compose --profile prod exec aggregator-prod node dist/aggregator.mjs --once`.
- Vider la base de production : `docker compose --profile prod down`, `docker volume rm veyro_db-data`, puis `docker compose --profile prod up -d --wait`. Les migrations recréent le schéma au démarrage de `app-prod` et l'agrégateur recollecte aussitôt. Conséquences fonctionnelles décrites en AGG-06. Opération destructive : à n'exécuter que sur décision explicite.
- Disque : `docker image prune -f` à chaque déploiement ; à 90 jours de rétention, la base reste de l'ordre de quelques dizaines de Mo.
