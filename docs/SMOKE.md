# Smoke checklist

## Local (dev) — recommended

Postgres + Redis в Docker. API / worker / frontend — локально через `npm run` (hot reload, без rebuild контейнеров).

`.env` уже указывает на `localhost` (`DATABASE_URL`, `REDIS_URL`, `VITE_API_URL`).

1. `cp .env.example .env` (если ещё нет)
2. `npm run docker:up` — только `postgres` + `redis`
3. `npm install`
4. `npm run build -w @seo/shared` (первый раз / после смены shared)
5. `npm run dev` — shared + api + worker + web
6. Open http://localhost:5173
7. Login `admin` / `admin`
8. Projects → Categories → Links → **Check** (status becomes checking → final; history sheet works)
9. Links summary strip shows counts (incl. Unknown); badges refresh while checking
10. Links export/import Excel template (selects with `Name (id)`); Sheets import accepts spreadsheet URL
11. Tools → **Discover** / **Index check** (paste URLs → progress; Index check pause/resume + CSV)
12. Links → **Check donor index** (row/bulk) → column updates `found`/`not_found`/…; History → donor SERP section (Tools Index check page still works separately)
13. Integrations → Connect Google (needs GOOGLE_CLIENT_* in `.env`) → edit Project bind GSC property → Nav **Search Console** → pick project + period → **Sync** → KPI/charts/pages fill after worker
14. Users / Roles / Languages
15. `GET http://localhost:3001/health` → success

Остановить infra: `npm run docker:down`

Если раньше поднимали полный compose — остановите app-контейнеры, чтобы порты 3001/5173 не конфликтовали:

```bash
docker compose --profile full stop api worker frontend
# или
npm run docker:down
npm run docker:up
```

## Docker full stack (редко)

Весь стек в контейнерах — нужен `--build` после правок кода.

```bash
npm run docker:full
```

- UI: http://localhost:5173
- API: http://localhost:3001/health
