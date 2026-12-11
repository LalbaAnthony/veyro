# Veyro

Tech news in a vertical feed, one article at a time, without an account: articles from 18 public sources, aggregated on the server, read on the original site.

In production at https://veyro.dev-it.app.

## Quick start

Requires Docker with Compose 2.22 or later. First run: `cp .env.example .env`.

```bash
docker compose --profile dev up --build --watch
```

The app is served at `http://localhost:3000` (the `PORT` of `.env`), with hot reload.

## Documentation

- [PRODUCT.md](PRODUCT.md): users, purpose and constraints.
- [DESIGN.md](DESIGN.md): design system.
- [docs/specifications.md](docs/specifications.md): functional requirements and their identifiers.
- [docs/architecture.md](docs/architecture.md): design of the system and the reasons behind it.
- [docs/development.md](docs/development.md): local environment, conventions, database and tests.
- [docs/deployment.md](docs/deployment.md): production, CI and operations.
- [docs/delivery-plan.md](docs/delivery-plan.md): development lots and their order.
