# SEO App

Tool for tracking backlinks / presence of your links on third-party pages.

## Stack

- Monorepo (npm workspaces): `frontend`, `backend`, `worker`, `packages/shared`
- PostgreSQL + Drizzle, Redis + BullMQ, Express, React/Vite

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/STAGES.md](docs/STAGES.md).

## Quick start

```bash
cp .env.example .env
cp docker-compose.services.example.yml docker-compose.services.yml
cp docker-compose.example.yml docker-compose.yml
npm run docker:network
npm run docker:up
npm install
npm run dev
```

`.env` — короткий: infra + `APP_URL`/`API_URL` + JWT (+ Google по желанию). Остальное с дефолтами или выводится само.

Compose files are gitignored. Templates: `docker-compose.services.example.yml`, `docker-compose.example.yml`.

При старте API сам создаёт таблицы (если нет) и сидит `admin` / `admin`. Миграции на этапе разработки не используем.

- API: http://localhost:3001
- UI: http://localhost:5173
- Login: `admin` / `admin`

Smoke checklist: [docs/SMOKE.md](docs/SMOKE.md).
