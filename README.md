# SEO App

Tool for tracking backlinks / presence of your links on third-party pages.

## Stack

- Monorepo (npm workspaces): `frontend`, `backend`, `worker`, `packages/shared`
- PostgreSQL + Drizzle, Redis + BullMQ, Express, React/Vite

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/STAGES.md](docs/STAGES.md).

## Quick start

```bash
cp .env.example .env
docker compose up -d postgres redis
npm install
npm run dev
```

При старте API сам создаёт таблицы (если нет) и сидит `admin` / `admin`. Миграции на этапе разработки не используем.

- API: http://localhost:3001
- UI: http://localhost:5173
- Login: `admin` / `admin`

Smoke checklist: [docs/SMOKE.md](docs/SMOKE.md).
