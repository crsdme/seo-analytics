# Smoke checklist

## Local (dev) — recommended

Postgres + Redis в Docker. API / worker / frontend — локально через `npm run` (hot reload, без rebuild контейнеров).

`.env` — `APP_URL` / `API_URL` на localhost; `DATABASE_URL` / `REDIS_URL` собираются из `POSTGRES_*` / `REDIS_PASSWORD`.

1. `cp .env.example .env` (если ещё нет)
2. `cp docker-compose.services.example.yml docker-compose.services.yml` и `cp docker-compose.example.yml docker-compose.yml` (если ещё нет)
3. `npm run docker:network` затем `npm run docker:up` — только `postgres` + `redis`
4. `npm install`
5. `npm run build -w @seo/shared` (первый раз / после смены shared)
6. `npm run dev` — shared + api + worker + web
7. Open http://localhost:5173
8. Login `admin` / `admin`
9. Projects → Categories → Links → **Check** (status becomes checking → final; history sheet works)
10. Links summary strip shows counts (incl. Unknown); badges refresh while checking
11. Links export/import Excel template (selects with `Name (id)`); Sheets import accepts spreadsheet URL
12. Tools → **Discover** / **Index check** (paste URLs → progress; Index check pause/resume + CSV)
13. Links → **Check donor index** (row/bulk) → column updates `found`/`not_found`/…; History → donor SERP section (Tools Index check page still works separately)
14. Integrations → Connect Google (needs GOOGLE_CLIENT_* in `.env`) → edit Project bind GSC property → Nav **Search Console** → pick project + period → **Sync** → KPI/charts/pages fill after worker
15. Users / Roles / Languages
16. `GET http://localhost:3001/health` → success

Остановить infra: `npm run docker:down`

## Docker app stack (prod-like)

Сначала services (`postgres` / `redis` / опционально `traefik`), затем приложение:

```bash
npm run docker:up
npm run docker:app
```

Остановить приложения: `npm run docker:app:down`
