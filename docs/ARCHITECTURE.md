# SEO App — Architecture

## Goal

SEO operations tool (not CRM). Monorepo skeleton inspired by Remnants (`dev-ts`): npm workspaces, shared Zod contracts, Express layered API — with **PostgreSQL + Drizzle**, **BullMQ + Redis**, and a separate **worker** for link checks.

## High-level

```
frontend (Vite/React) ──JWT cookies──► backend (Express)
                                           │
                     packages/shared (Zod) │
                                           ▼
                                      PostgreSQL
                                           ▲
backend ──enqueue──► Redis/BullMQ ──► worker ──fetch/parse──► target pages
                           │              │
                           └──────────────┴──► PostgreSQL (LinkCheck + Link.status)
```

## Packages

| Path | Role |
|------|------|
| `packages/shared` | Zod API contracts, DTOs, permissions, response envelope |
| `backend` | HTTP API, Drizzle repos, auth, BullMQ producer |
| `worker` | BullMQ consumers, HTML parse, scheduler, `FetchTransport` |
| `frontend` | SPA: Projects, Link categories, Links, Users, Roles, Languages |

## Request pipeline (backend)

```
route → validate(Zod) → checkPermissions → validateResponse → controller → service → mapper → repository (Drizzle)
```

- Controllers: no domain logic
- Services: orchestration; no hand-built DTOs (use mappers)
- Repositories: DB only; no `Response*` types
- Mappers: DB row ↔ DTO only

## API shape

`/api/<entity>/<method>` — typically `GET /get`, `POST /create|edit|remove`.

Links also: `POST /api/links/check` → enqueue job (does not fetch inline).

Response envelope:

```json
{ "status": "success"|"error", "code": 200, "message": "...", "data": {} }
```

## Domain (MVP)

### Project
`id`, `name`, `domain` (owned site e.g. `mysite.com`), `gscPropertyUri?`,
`gaPropertyId?`, `googleConnectionId?` (which Google account owns GSC/GA properties), timestamps.

### LinkCategory
`id`, `projectId`, `name`, timestamps. Selectable on Links page.

### Link
`id`, `projectId`, `categoryId?`, `sourceUrl`, `targetUrl`, `expectedAnchor?`,
`checkInterval` (`hourly`|`daily`|`weekly`|`manual`), `status` (incl. `checking`),
`lastCheckedAt`, `nextCheckAt`, `isActive`,
last check signals: `foundRel`, `isDofollow`, `metaRobots`, `xRobotsTag`, `isIndexable`, `redirectChain`,
Donor SERP index (best-effort on `sourceUrl`): `serpIndexStatus`, `serpIndexCheckedAt`.
GSC performance (12‑mo): `gscClicks`, `gscImpressions`, `gscCtr`, `gscPosition`, `gscPerfSyncedAt`.
`GET /api/links/summary`: status counts + health (`dofollow`/`nofollow`/`dofollowUnknown`, SERP buckets, `byCategory`).

### Goal *(Stage 26)*
`id`, `projectId`, `createdBy?`, `kind` (`checkpoint`|`monthly`), `metric`, `scopeType` (`project`|`site_page`),
`scopeId?`, `targetValue`, `baselineValue?`, `periodStart?`, `periodEnd?`, `title?`, `achievedAt?`, timestamps.
Progress computed on read from Links / GSC / GA / text documents. UI: `/overview` + page Cockpit targets.
Notifications: `goal.at_risk`, `goal.achieved`.

### LinkCheck
History row per run: `result`, `httpStatus?`, `foundHref?`, `foundAnchor?`, `errorMessage?`, `durationMs?`,
plus same enrichment fields as Link (rel / robots / redirects).

### LinkSerpInspection
Per donor SERP check: `verdict` (`found`|`not_found`|`error`|`blocked`), http/error/duration/provider.
Read via `GET /api/links/serp-inspections?linkId=`. Reuses worker `IndexCheckProvider` (same as Tools Index Check).

### GscPageMetrics
History row per Performance sync: period + clicks/impressions/ctr/position for a link.
Primary UI values are denormalized on Link.

### GoogleConnection
User-level OAuth tokens (encrypted); **multi-account** per user (`unique(user_id, email)`).
Scopes: Search Console + **Sheets (read/write)** + Analytics (readonly) + **Drive `drive.file`** (not full Drive). Project binds one connection + GSC/GA properties + optional `driveFolderId` / `contentSelector`.

### GaPropertyDaily / GaPageMetrics
Daily property KPIs (sessions, users, engaged sessions, engagement rate) and per-period pagePath breakdown. Separate from GSC fact tables.

### UserRole
`id`, `name`, `permissions[]`, `active`, timestamps. Source of truth for access rights.

### User
`id`, `name`, `login`, `passwordHash`, `roleId`, `active`, timestamps. JWT/`/me` expose flat `permissions[]` resolved from the role.
Assigned projects via **ProjectMember** (`project_members`: `projectId`, `userId`). Access = owner **or** member **or** `other.admin`. Create project still sets `ownerId` to the creator.

### Notification (in-app)
`notifications`: per-user inbox rows (`type`, `projectId`, `entityType`/`entityId`, `title`, `body`, `href`, `readAt`).
Types include link/page events plus `goal.at_risk` / `goal.achieved` (entity `goal`).
`notification_preferences`: per-user toggles by type (missing row = enabled).
Recipients for project events = owner + members. No email/push in MVP.

### Language
`id`, `name`, `code` (unique), `priority`, `main`, `active`, timestamps. Catalog of content locales; UI locale switching uses `ru`/`en` bundles separately.

### AuditLog
Append-only history of create/edit/remove: `resourceType`, `resourceId`, `action`, `changes[]` (`path`/`before`/`after`), `createdBy`.

## Queue & worker

- Queue `link-checks`: HTML presence/anchor/rel/robots/redirects; jobId `link-{id}`; sets `checking` on enqueue
- Queue `link-serp-index-checks`: donor (`sourceUrl`) SERP visibility via `IndexCheckProvider`; jobId `link-serp-{id}`; writes `serpIndexStatus` + `link_serp_inspections`
- Queue `gsc-performance-sync`: Search Analytics daily + page breakdown; jobId `gsc-perf-{projectId}-{period}`
- Queue `ga-performance-sync`: GA4 daily + page breakdown; jobId `ga-perf-{projectId}-{period}`
- Queue `index-checks`: Tools mass SERP check for pasted URLs; jobId `index-check-{itemId}`; same provider seam; pause/resume + auto-pause; max 1000 URLs/job
- Mini GSC UI: `/gsc` → `GET /api/gsc/overview`, `POST /api/gsc/sync`; tables `gsc_property_daily`, `gsc_page_metrics`
- Mini GA4 UI: `/analytics` → `GET /api/analytics/overview`, `POST /api/analytics/sync`; tables `ga_property_daily`, `ga_page_metrics`
- Tools UI: `/tools/link-discover`, `/tools/index-check` (standalone; Links uses the same provider, not this job table)
- Per-domain limiter on `sourceUrl` hostname for HTML fetches; shared `google-serp` slot for Tools + Links SERP checks
- Scheduler enqueues due HTML links where `nextCheckAt <= now` and `isActive` and interval ≠ `manual`

### FetchTransport (MVP + future)

```ts
interface FetchTransport {
  fetch(url: string, opts: FetchOpts): Promise<FetchResult>
}
// MVP: DirectFetchTransport (manual redirect chain)
// Later: ProxyPoolTransport
```

### Google integrations

Hub: `backend/src/integrations/google` (OAuth multi-account + `gsc` + `sheets` + `analytics` + `drive` adapters).
Services must not call `googleapis` outside this folder. Worker mirrors GSC inspect / GA4 reports via project-bound (or owner) tokens.
Missing Analytics/Drive scope → reconnect (Integrations shows `hasAnalytics` / `hasDrive`). Project binds `gaPropertyId` alongside GSC and optional `driveFolderId`.
Drive uses least-privilege `drive.file`: create project folder in-app, or pick an existing folder via Google Picker (`GET /api/integrations/google/picker-session` + `GOOGLE_API_KEY`). Full Drive is not requested.
Drive UI: `/documents` → `POST /api/drive/bind`, `GET /api/drive/list`, `POST /api/drive/ensure-tree` (starter folders: audit / techtasks / text / links).

## Auth

JWT access + refresh in httpOnly cookies. Permissions come from `user_roles` and are mirrored FE/BE (`project.get`, `link.create`, `integration.google`, …). `other.admin` bypasses checks.

## IDs

UUID strings (`gen_random_uuid()` / app-side `crypto.randomUUID()`).

## Domain boundaries (keep separate)

| Concept | Meaning | Primary tables / UI |
|---------|---------|---------------------|
| **Link** | Donor/backlink monitoring (`sourceUrl` → `targetUrl`) | `links`, link checks, donor SERP |
| **GSC metrics** | Search Console performance for property/pages | `gsc_property_daily`, `gsc_page_metrics`, `/gsc` |
| **SitePage** *(Stage 14)* | Owned-site URL inventory from sitemap / manual; groups + content audit | `site_pages`, `page_groups`, snapshots, `/site-pages` |
| **Keyword** *(Stage 15)* | Project semantic core; attach to SitePages; segments dictionary (M2M) | `keywords`, `keyword_segments`, `keyword_segment_links`, `site_page_keywords`, `/keywords` |
| **GA4 metrics** *(Stage 16)* | On-site Analytics for bound property | `ga_property_daily`, `ga_page_metrics`, `/analytics` |
| **Drive / Sheets** *(18–22)* | Folder bind *(18)*; attachments *(19)*; reference sync + templates *(20/20.1)*; domain Sheet publish *(21/21b/21c)*; Master index *(22)* | `driveFolderId`, `contentSelector`, `masterSheetId`, `drive_attachments`, `site_page_references`, `links_sheet` / `keywords_sheet` / `texts_sheet` |
| **Goal** *(Stage 26)* | Checkpoints + monthly ops targets; page targets in Cockpit; not a task list | `goals`, `/overview`, Cockpit strip |
| **Report** *(Stage 27 / 27.1)* | Frozen period snapshot after GSC/GA sync; Doc in Drive `reports/`; Master Index `Reports` tab | `reports`, Overview + Drive link + Master index |

Do not collapse SitePage into Link or into GSC page rows — join by normalized URL when a cross-view is needed. Drive/Sheets are not a second database.

## Out of MVP / later

Still deferred until their stages: proxy pool UI, billing, Socket.IO (realtime bell), full OpenAPI, GSC query/country/device dimensions, AI content editor. In-app notifications (Stage 24) ship without Socket.IO — FE polls unread.

**Documented next stages** (see `docs/STAGES.md` — north star + agent boundaries):

**Core data line**

- **14 — Site pages:** sitemap/list → multi page groups → audit snapshots → list + detail shell *(done)*
- **15 — Semantic core:** project keyword catalog + segments + attach from Keywords / Page detail *(done)*
- **16 — GA4:** OAuth + property bind + sync overview (complement to Mini GSC) *(done)*
- **17 — Page cockpit:** assemble GSC / GA / Links onto SitePage detail by normalized URL *(done)*

**Drive / Sheets MVPs (after 14–17)**

- **18 — Drive folder bind/browse** (+ starter tree: audit, techtasks, text, links, …) *(done)*
- **19 — Attach Drive files to entities** *(done)*
- **20 — Doc/Sheet reference vs site snapshot compare** *(done)* — `site_page_references` + job `site-page-reference-sync`; Meta/Content tabs show expected vs live
- **20.1 — Coverage compare + template generate** *(done)* — text coverage %; `contentSelector` (default `.seo-app-content`, editable; comma list joins all matches; none → `body`); `POST /api/drive/generate-templates` (meta Sheet + text Docs)
- **Text Editor ↔ page Content** — Page Content tab → `/text-editor?sitePageId=` → Save → Push Drive (tabs **TEXT** then **BRIEF**) → auto `site-page-reference-sync`; etalon text is **TEXT** tab only; Content shows expected vs live + coverage
- **21 — Domain Sheet publish (Links)** *(done)* — `POST /api/sheets/publish-domain` `{domain:'links'}` → Drive `links/purchased-links` + `links_sheet` attach
- **21b — Keywords Sheet publish** *(done)* — `{domain:'keywords'}` → Drive `semantics/semantics` + `keywords_sheet` attach
- **21c — Texts Sheet publish** *(done)* — `{domain:'texts'}` → Drive `text/texts` + `texts_sheet` attach (`id,url,path,tzDocUrl,textDocUrl`)
- **22 — Master index Sheet** *(done)* — `POST /api/sheets/refresh-master` → Drive root `master` + `projects.masterSheetId`
- **23 — Project access** *(done)* — `project_members`; owner \|\| member \|\| admin
- **24 — In-app notifications** *(done)* — inbox + prefs; link/page events
- **25 — Links health summary** *(done)* — summary dofollow / SERP / category cards on Links
- **26 — Goals + Overview** *(done)* — `goals` entity, `/overview`, Cockpit page targets, monthly at-risk alerts
- **27 / 27.1 — Period Report** *(done)* — sync GSC+GA then freeze snapshot; Doc in Drive `reports/`; Master Index lists reports

**SoT rule:** App DB operates; Drive stores files; domain Sheets are publish surfaces; Master Sheet is a human index of links.
Reference sync reads Drive Docs/Sheets attached as `meta_source` / `text_source` and compares to the latest SitePageSnapshot — it does not write back to the site.
For Google Docs used as `text_source` (Text Editor push), only the **TEXT** tab is hashed/excerpted; the **BRIEF** tab is ignored for page compare.
