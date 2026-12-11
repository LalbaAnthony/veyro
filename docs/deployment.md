# Veyro — Deployment and operations

Production, `https://veyro.dev-it.app`, runs on a single VPS: Docker Compose for the services, with Apache on the host as the front end. There is no staging environment: `develop` is validated by CI, `main` is deployed. The design is described in [architecture.md](architecture.md), the local environment in [development.md](development.md).

## Image

- A single image, public on Docker Hub: `docker.io/<DOCKERHUB_USERNAME>/veyro-app:<sha>-<run_id>`, platform `linux/amd64`. The tag combines the full commit SHA with the ID of the GitHub Actions run that built it: the same commit rebuilt by the monthly redeploy gets a new tag, and a published tag is never overwritten. No `latest` tag.
- Every build pulls the base image again (`build --pull`): `node:26-alpine` tracks Node 26 and Alpine patches.
- `Dockerfile.prod`, multi-stage: dependency installation (`npm ci`, BuildKit cache), build (`npm run build`), then a runtime stage on `node:26-alpine` that contains only `.output/` (Nitro, server dependencies included), `dist/aggregator.mjs`, `dist/migrate.mjs` and `server/db/migrations/`. No `node_modules` at runtime, non-root user `node`, `NODE_ENV=production`.
- The image contains no secrets and no environment-specific values, so it can be public.

## Production services

`docker-compose.yml`, `prod` profile:

| Service           | Command                                                       | Ports                    | Depends on                              | Healthcheck                                          |
| ----------------- | ------------------------------------------------------------- | ------------------------ | --------------------------------------- | ---------------------------------------------------- |
| `app-prod`        | `node dist/migrate.mjs`, then `node .output/server/index.mjs` | `127.0.0.1:${PORT}:3000` | `db` healthy                            | `wget -q --spider http://127.0.0.1:3000/api/health`  |
| `aggregator-prod` | `node dist/aggregator.mjs`                                    | none                     | `app-prod` healthy (migrations applied) | none: it serves no traffic and nothing depends on it |
| `db`              | `postgres:18-alpine` image                                    | none                     |                                         | `pg_isready`                                         |

- All services: `restart: unless-stopped`; `init: true` for `app-prod` and `aggregator-prod`.
- `app-prod` listens on `127.0.0.1` only: Docker publishes ports by bypassing the host firewall (UFW), so publishing on all interfaces would expose the app without TLS and allow `X-Forwarded-For` to be spoofed, and therefore rate limiting to be bypassed.
- Named volume `db-data` for PostgreSQL; the `veyro` user and database are hardcoded in the Compose file, the password comes from `${DB_PASSWORD}`.
- Docker logs use `json-file` with rotation (`max-size: 10m`, `max-file: 3`) on all three services; otherwise they grow without bound on the VPS disk.

## Production `.env` file

Written by CI to `DEPLOY_PATH` on every deployment, with `600` permissions. It is never edited by hand: any change goes through the GitHub secrets and a deployment.

| Variable          | Source                                     | Purpose                                                    |
| ----------------- | ------------------------------------------ | ---------------------------------------------------------- |
| `PORT`            | `PORT` secret                              | Loopback port of `app-prod`, target of the Apache proxy.   |
| `DB_PASSWORD`     | `DB_PASSWORD` secret                       | PostgreSQL password.                                       |
| `NUXT_PUBLIC_URL` | `NUXT_PUBLIC_URL` secret                   | Public URL, passed to the aggregator for its `User-Agent`. |
| `IMAGE_REGISTRY`  | `docker.io/` + `DOCKERHUB_USERNAME` secret |                                                            |
| `IMAGE_TAG`       | `<sha>-<run_id>` of the deployed build     |                                                            |

- `DB_PASSWORD` contains only `[A-Za-z0-9]` characters (for example `openssl rand -hex 32`): it is inserted as is into `DATABASE_URL`, where a special character would break the URL.
- Changing `DB_PASSWORD` does not change the password of an existing database: PostgreSQL reads `POSTGRES_PASSWORD` only when the volume is initialized. To change it, either run `ALTER USER veyro PASSWORD '...'` in the `db` container before deploying, or wipe the database (Operations section).

## GitHub secrets

All defined as repository secrets.

| Secret               | Usage                                                                                                                          | Format                                                                                                                     |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| `GITHUB_TOKEN`       | Provided automatically by GitHub Actions, nothing to create. Permissions declared in each workflow (`contents: read`).         |                                                                                                                            |
| `DOCKERHUB_USERNAME` | Docker Hub login, image prefix.                                                                                                | Username.                                                                                                                  |
| `DOCKERHUB_TOKEN`    | Docker Hub login for the push.                                                                                                 | Read-write Docker Hub personal access token, never the account password.                                                   |
| `SSH_HOST`           | VPS host.                                                                                                                      | Hostname or IP.                                                                                                            |
| `SSH_PORT`           | VPS SSH port.                                                                                                                  | Integer.                                                                                                                   |
| `SSH_USER`           | Deployment user.                                                                                                               | Dedicated user, member of the `docker` group.                                                                              |
| `SSH_PRIVATE_KEY`    | Deployment key.                                                                                                                | Dedicated ed25519 key, without a passphrase, whose public key is the only one authorized for `SSH_USER`.                   |
| `SSH_KNOWN_HOSTS`    | Verification of the VPS fingerprint. Without it, CI would have to disable host key checking and would accept a spoofed server. | Output of `ssh-keyscan -p <SSH_PORT> <SSH_HOST>`, checked against the fingerprint displayed on the VPS before being saved. |
| `PORT`               | Production `.env`.                                                                                                             | `4348`, the proxy port of `apache.conf`: the two must be identical.                                                        |
| `NUXT_PUBLIC_URL`    | Production `.env`.                                                                                                             | `https://veyro.dev-it.app`, without a trailing slash.                                                                      |
| `DB_PASSWORD`        | Production `.env`.                                                                                                             | 64 hexadecimal characters.                                                                                                 |
| `DEPLOY_PATH`        | VPS directory that receives `docker-compose.yml` and `.env`.                                                                   | Absolute path, for example `/opt/veyro`, owned by `SSH_USER`.                                                              |

All these secrets are masked in Actions logs, including non-sensitive values such as `PORT` or `NUXT_PUBLIC_URL`.

## Workflows

Conventions of the github-actions skill: `*.flow.yml` files (triggered by events) and `*.inc.yml` files (reusable, `workflow_call` only), in `.github/workflows/`.

| File               | Trigger                                                                                                                        | Contents                                                                                                                                                                                                                                                                                                   |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `checks.inc.yml`   | `workflow_call`, input `docker-build` (boolean, default `true`)                                                                | Jobs `audit` (`npm audit --audit-level=critical`), `lint` (ESLint, `nuxt typecheck`), `test` (Vitest, `postgres:18-alpine` service), `e2e` (production build, migrations, seeder, Playwright Chromium and WebKit), `image` (build of `Dockerfile.prod` without push, if `docker-build`).                   |
| `checks.flow.yml`  | `pull_request` to `develop` and `main`, `push` to `develop`                                                                    | Includes `checks.inc.yml`. Per-branch concurrency, `cancel-in-progress: true`.                                                                                                                                                                                                                             |
| `publish.inc.yml`  | `workflow_call`, input `image-tag`, secrets `DOCKERHUB_USERNAME`, `DOCKERHUB_TOKEN`                                            | `docker compose --env-file .env.example --profile prod build --pull app-prod`, Docker Hub login, then `push app-prod`, with `IMAGE_REGISTRY` and `IMAGE_TAG` provided by the job environment (taking precedence over the file).                                                                             |
| `deploy.inc.yml`   | `workflow_call`, input `image-tag`, SSH secrets, `PORT`, `NUXT_PUBLIC_URL`, `DB_PASSWORD`, `DEPLOY_PATH`, `DOCKERHUB_USERNAME` | Key and `known_hosts` written on the runner, `DEPLOY_PATH` created if it is missing, `docker-compose.yml` copied with `scp`, `.env` written over `ssh` (`umask 077`), then on the VPS: `docker compose --profile prod pull`, `docker compose --profile prod up -d --no-build --remove-orphans --wait`, then removal of the unused images (Operations section).                               |
| `release.flow.yml` | `push` to `main`; `schedule` on the 1st of each month at 04:17 UTC (`17 4 1 * *`); `workflow_dispatch`                         | `guard` job that fails if `github.ref` is not `refs/heads/main`, then `checks.inc.yml` (`docker-build: false`), `publish.inc.yml` and `deploy.inc.yml`, with `image-tag: ${{ github.sha }}-${{ github.run_id }}`. Concurrency group `release`, `cancel-in-progress: false`: two deployments never overlap. |

- `checks.inc.yml` is included by two flows; `publish` and `deploy` are standard stages isolated behind an interface of inputs and secrets.
- `publish` depends on every job in `checks.inc.yml`: a single failure, `audit` included, blocks publishing and therefore deployment. On a pull request, the same failure blocks the merge through the required checks.
- `--wait` fails the job if a service does not reach a healthy state: a broken deployment shows up red in Actions.
- SSH and SCP are invoked directly on the runner, without any third-party action. The only Docker action, the official `docker/login-action`, is pinned by commit SHA and runs after the build, so that the dependencies run during the build never see the token; the BuildKit of the runner is enough, without `docker/setup-buildx-action`.
- `actionlint` runs on `.github/workflows/` whenever that directory changes: `actionlint.flow.yml`, on pull requests and on pushes to `develop` and `main` filtered on that path, through the `rhysd/actionlint` image pinned by version, which bundles shellcheck. Being path-filtered, it is not a required check.

### Dependency audit

- The `audit` job runs `npm audit --audit-level=critical` against the whole lockfile, dev dependencies included: build and test tooling runs in CI and in the image build stage. It fails as soon as a critical-severity vulnerability is known; lower severities are reported without blocking.
- The audit reads the npm registry advisory database at run time: a check can turn red without any code change, on a pull request as well as on the monthly redeploy.
- npm audit has no exception list. An unfixed critical vulnerability is handled by updating or removing the dependency, by an `overrides` entry in `package.json` pointing to a safe version, or by an explicit change of the threshold in `checks.inc.yml`.
- An outage of the registry audit service fails the job and blocks the deployment; re-running the job is enough.

### Monthly redeploy

- On the 1st of each month at 04:17 UTC, `release.flow.yml` runs exactly the same pipeline as a push, on the latest commit of `main`: checks (audit included), publish, deployment.
- Purpose: apply base image patches without any code change. The app image is rebuilt on the latest `node:26-alpine` (`build --pull`); on the VPS, `docker compose --profile prod pull` fetches the latest `postgres:18-alpine` and `up -d` recreates `db` if that image changed. PostgreSQL 18 patch releases are compatible with the existing volume.
- npm dependencies do not change: `npm ci` installs the committed `package-lock.json`. Updating them remains a code change.
- The redeploy recreates the containers whose image changed: the API is unavailable for a few seconds, during which the PWA keeps running on its reserve (FEED-16).
- An unfixed critical vulnerability also blocks this run, and with it the base image patches, until the audit passes again.
- GitHub runs `schedule` only on the repository's default branch, which must remain `main`. If it changes, the `guard` job fails the run instead of deploying another branch.
- GitHub notifies the failure of a scheduled run to the person who last modified the workflow's `cron` line, not to the whole team.
- Minute 17 avoids the top of the hour, when GitHub delays or even drops scheduled runs under heavy load.
- If the repository is public, GitHub disables scheduled workflows after 60 days without activity on the repository: the monthly redeploy stops until it is re-enabled in the Actions tab.
- `workflow_dispatch` runs the same pipeline manually on `main`, for example to apply a base image patch without waiting.

## VPS prerequisites

- Docker Engine and Compose 2.22 or later.
- `SSH_USER` dedicated to deployment, key-based authentication only, member of the `docker` group. This group is equivalent to root access on the host: the deployment key must be treated as such.
- `DEPLOY_PATH` owned by `SSH_USER`. The deployment creates it if it is missing, which requires write access to its parent directory: under a directory owned by root, such as `/opt`, it must be created by hand.
- Apache 2.4 with `mod_ssl`, `mod_http2`, `mod_rewrite`, `mod_proxy`, `mod_proxy_http`, `mod_headers`, `mod_deflate`, `mod_filter`; TLS certificate managed on the host by Certbot (webroot `/var/www/certbot`).
- Outbound HTTPS allowed to Docker Hub and to the sources.

## Apache

- `apache.conf`, at the repository root, is the version-controlled copy of the production virtual host. CI never deploys it. Any change is applied by hand on the VPS (`apachectl configtest`, then reload) and carried over to the repository in the same pull request, so that the two stay identical.
- The proxy port, `4348`, is hardcoded in it: it must equal the `PORT` secret. Changing one requires changing the other.
- Apache handles TLS, HTTP/2, the HTTP to HTTPS redirect (except Certbot's ACME challenges), HSTS, the compression of the responses and the proxy. The other security and cache headers are set by the app (see [architecture.md](architecture.md#security)).
- `mod_proxy_http` appends the client IP as the last entry of `X-Forwarded-For`, which the app uses for rate limiting.

## First deployment

1. DNS record pointing `veyro.dev-it.app` to the VPS; TLS certificate issued by Certbot.
2. Virtual host installed from `apache.conf`, `apachectl configtest`, Apache reload.
3. Deployment user and authorized public key created, and `DEPLOY_PATH` if the deployment cannot create it (see [VPS prerequisites](#vps-prerequisites)).
4. GitHub secrets created (table above).
5. Push to `main`: the `release` workflow tests, publishes and deploys.
6. Check: `docker compose --profile prod ps` in `DEPLOY_PATH`, all services `running`, `app-prod` and `db` `healthy`; the `aggregator-prod` logs show the first collection.

## Rollback

- Standard method: `git revert` the faulty commit on `main`. The push triggers a regular deployment.
- Migrations are forward-only. Redeploying an image that predates a migration can fail against the new schema; in that case, the revert must include a reverse migration, or the database is wiped (the database is disposable, with the consequences set out in AGG-06).

## Operations

- Logs: `docker compose --profile prod logs -f app-prod aggregator-prod` in `DEPLOY_PATH`. The aggregator writes one JSON line per source and per collection.
- Monitoring: logs only, no alerting. A failing source or a stopped aggregator goes unnoticed as long as nobody reads the logs; this is an accepted limitation.
- Immediate collection: `docker compose --profile prod exec aggregator-prod node dist/aggregator.mjs --once`.
- Wiping the production database: `docker compose --profile prod down`, `docker volume rm veyro_db-data`, then `docker compose --profile prod up -d --wait`. Migrations recreate the schema when `app-prod` starts and the aggregator collects again right away. Functional consequences are described in AGG-06. Destructive operation: run it only on an explicit decision.
- Disk: every deployment removes the app images that no container uses, selected by the label of `Dockerfile.prod` (`docker image prune -a -f --filter label=org.opencontainers.image.title=veyro-app`) so that the images of the other projects of the VPS are kept, then the untagged images (`docker image prune -f`). The second command alone would keep every release, since each one has its own tag. With 90-day retention, the database stays on the order of a few tens of MB.
