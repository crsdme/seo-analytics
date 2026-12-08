# SEO App — Stages (agent boundaries)

Each stage is owned by one agent. Do not expand into another stage’s files unless listed under **Allowed touch**. Fill **Contracts** before coding consumers.

**Completed (do not reopen as stage work):** 0 Docs → 1 Scaffold → 2 Shared → 3 Backend core → 4 Domain API → 5 Worker → 6 Frontend MVP → 7 Compose/smoke → 8 Link enrichment → 9 CSV import/export → 10 Google hub + Sheets → 11 Mini GSC → 12 Index Check → 13 Links donor SERP → 14 Site pages → 15 Semantic core → 16 GA4 → 17 Page cockpit → 18 Drive folder bind/browse → 19 Drive attachments → 20 Content reference sync → 21 Domain Sheet publish (Links) → 21b Keywords → 21c Texts → 22 Master index Sheet → **23 Project access + Users/Roles UX** → **24 In-app notifications** → **25 Links health summary** → **26 Goals + Overview** → **27 Period Report**. Living source of truth for shipped behavior: `docs/ARCHITECTURE.md`.

**Next:** **27.1** Drive `reports/` Doc export *(deferred)*.

---

## Product north star (why these stages exist)

SEO work today scatters across chats, random Sheets, Docs, and Drive folders. The app exists so **one project has one place to operate**: owned URLs, purchase links, GSC/GA, semantic core, texts, and audits — without dumping everything into a single overloaded screen.

**Source of truth split (do not blur):**

| Layer | Role |
|-------|------|
| **App DB** | Operational truth: entities, statuses, audits, metrics sync, attachments metadata |
| **Google Drive** | File storage: project folder tree (`audit`, `techtasks`, `text`, `meta`, `links`, `semantics`, …), Docs/Sheets as artifacts |
| **Domain Sheets** | Working tables for one domain (semantics-only, purchased links, texts+TZ links, …) |
| **Master Sheet** | Thin index: rows/columns that **link out** to domain Sheets/Docs; refreshed from the app, not hand-edited as the system of record |

**UI split (do not blur):**

```
Project (connections + Drive root)
  ├─ Pages          → inventory + audits          → Page detail (assemble by URL)
  ├─ Keywords       → full semantic core
  ├─ Documents      → Drive browse / attach (later stages)
  ├─ Links          → purchase / donor checks
  ├─ GSC            → Search property overview
  └─ Analytics      → GA4 property overview
```

Page detail is the only “glue” screen (content / meta / keys / GSC / GA / backlinks for **one URL**). Catalogs stay separate.

**Delivery rule:** core data line (14–17) is done. Ship **Drive / Sheets as small MVPs** (18+). Never block Stage 14 on Drive folder templates or a Master Sheet.

---

## Stage 14 — Site pages (sitemap → page groups → content checks)

| Field | Value |
|-------|--------|
| **Owner scope** | Owned-site URL inventory: import from sitemap/manual list, multi **page groups** (≠ Link categories, ≠ Keyword segments), light keywords on page, audit meta/text, snapshot history |
| **Depends on** | Auth, worker `FetchTransport`, Projects with `domain`; Links/GSC stay separate entities |
| **Files** | `packages/shared` site-page (+ page-group, keyword attach, snapshot) schemas; backend site-page + sitemap + page-group routes/services/repos; queues `sitemap-import`, `site-page-audit`; worker processors; FE `/site-pages` list + `/site-pages/:id` detail; Settings `/settings/page-groups` |
| **Contracts** | Permissions: `site-page.*`, `page-group.*`. Domain rule: **SitePage** = owned-site URL; **Link** = donor/backlink; **GSC/GA metrics** = rollups — do not merge tables. Join later by normalized URL only |
| **DoD** | Project sitemap URL (or discovered `/sitemap.xml`) or pasted URL list → enqueue import → paginated list with multi groups + last audit signals → CRUD page groups → attach keywords on pages → audit job stores title/description/h1/canonical/robots + text excerpt/hash → snapshot history UI |
| **Out of scope** | Full semantic-core catalog (Stage 15), Drive/Docs as text source of truth, GA on the same page, Master Sheet, AI rewrite, merging with Links CRUD |

### Stage 14 — schema sketch

- `PageGroup`: `id`, `projectId`, `name`, `color`, timestamps *(Settings dictionary; ≠ LinkCategory)*
- `SitePage`: `id`, `projectId`, `url`, `path`, `source` (`sitemap`\|`manual`), `lastAuditedAt`, timestamps
- `PageGroupLink`: many-to-many `sitePageId` ↔ `groupId` (e.g. `ОСНОВНАЯ` + `ТЕЛЕФОНЫ`)
- `SitePageKeyword`: attach row `id`, `sitePageId`, `keywordId` → catalog Keyword (Stage 15)
- `SitePageSnapshot`: `id`, `sitePageId`, `fetchedAt`, `httpStatus?`, `title?`, `metaDescription?`, `h1?`, `canonical?`, `metaRobots?`, `textHash`, `textExcerpt` (bounded)
- `SitemapImportJob`: status/progress (same pattern as index-check jobs)
- API: `/api/site-pages/...`, `/api/page-groups/...`
- Worker: sitemap fetch/parse (index + nested, cap); audit via `FetchTransport` + cheerio; per-domain rate limit on project domain

### Stage 14 — product notes

- **Page groups** answer “how to group URLs”; a page can have **multiple** groups (with colors) — no separate `isPrimary` flag
- **Audit** = fetch live HTML and store a snapshot (meta + text hash/excerpt) for later compare; not GSC/GA
- Snapshot history shows field-level diff vs previous snapshot
- Sitemap re-import soft-archives missing `source=sitemap` URLs (`archivedAt`); returning URLs are restored
- Bulk group assign (`add`/`set`/`remove`) + filters: without group / never audited / archive state
- Keyword presence checks run against latest snapshot (title/H1/body excerpt — rules versioned in code)
- Prefer sitemap discovery; manual/list import is the escape hatch
- Detail page may show empty placeholders for Search/Traffic/Backlinks/Documents — **no implementation** until later stages
- Deferred in Stage 14: scheduled re-audit (daily)

---

## Stage 15 — Semantic core (keywords catalog)

| Field | Value |
|-------|--------|
| **Owner scope** | Project-wide semantic core: keywords with frequency, locale, priority, multi **keyword segments**; M2M attach to SitePages. Replaces “keywords only live on a page” |
| **Depends on** | Stage 14 SitePage (for attach); Projects; Languages (locale dictionary) |
| **Files** | `packages/shared` keyword + keyword-segment schemas; backend keyword / keyword-segment stacks; FE `/keywords` + Settings `/settings/keyword-segments`; page detail Keywords tab attaches from catalog |
| **Contracts** | `Keyword`: `id`, `projectId`, `phrase`, `locale?`, `frequency?`, `priority?`, timestamps. `KeywordSegment` dictionary + `KeywordSegmentLink` M2M. `SitePageKeyword` attach (`sitePageId`, `keywordId`, sortOrder) |
| **DoD** | Paginated СЯ list + filters → CRUD keywords → attach/detach to SitePages from Keywords **and** Page detail (catalog SelectMenu) → page still shows its keys + presence checks → import/export xlsx/csv/Sheets |
| **Out of scope** | Rank tracking, auto-clustering AI, Master Sheet / Drive sync (later stages) |

### Stage 15 — product notes

- App DB owns the semantic core; Drive/Sheets publish comes only in later MVPs
- **Page groups ≠ Keyword segments ≠ Link categories**
- `priority` = manual list sort weight (not search volume; volume = `frequency`)
- Locale values come from Languages settings; Excel export uses locale dropdown from active languages
- Frequency and segments are first-class; keep MVP columns small

---

## Stage 16 — Google Analytics (GA4) mini dashboard

| Field | Value |
|-------|--------|
| **Owner scope** | GA4 sync + overview alongside Mini GSC: on-site traffic for a project property |
| **Depends on** | Google OAuth hub + Mini GSC patterns; ideally after GSC UX is trusted |
| **Files** | Google hub `analytics` adapter; OAuth scope GA4; Project `gaPropertyId?`; queue `ga-performance-sync`; tables `ga_property_daily` (+ optional page breakdown); FE `/analytics` |
| **Contracts** | `GET /api/analytics/overview?projectId&period`; `POST /api/analytics/sync`; list GA4 properties like GSC bind; periods reuse rolling + calendar month where practical |
| **DoD** | Connect/reconnect with Analytics scope → bind GA4 property → sync → KPI set + daily series + top pages table; storage separate from GSC |
| **Out of scope** | Events/funnels builder, BigQuery, mixing GA+GSC fact tables, Realtime API, full Page-detail charts (wire in Stage 17) |

### Stage 16 — product notes

- GSC = Search demand; GA4 = on-site behavior — keep UIs and schemas distinct
- Missing OAuth scope → explicit reconnect (same lesson as Search Console)
- MVP metrics: sessions, total users, engagement (or engaged sessions); page breakdown if quota-friendly

---

## Stage 17 — Page cockpit (assemble by URL)

| Field | Value |
|-------|--------|
| **Owner scope** | Make SitePage detail the single “open this URL and see truth” screen: wire read-only slices from GSC, GA, Links; keep catalogs as source screens |
| **Depends on** | Stages 14–16; existing Links + Mini GSC |
| **Files** | FE Page detail tabs; thin backend aggregate or parallel queries (`site-pages/cockpit` optional); no new merged fact table |
| **Contracts** | Inputs: `sitePageId` + period. Outputs: latest snapshot health, keywords, GSC page metrics for normalized URL, GA page metrics if present, Links where `targetUrl` matches (optional date filter). Join key = normalized project URL/path only |
| **DoD** | From Pages list → detail shows Overview + Meta/Content/Keywords/History + Search (GSC period compare) + Traffic (GA) + Backlinks (purchased/checked links for period). Empty states when a source is unbound |
| **Out of scope** | Editing Links/GSC/GA inside cockpit, Drive file picker, Master Sheet, rewriting content in-app |

### Stage 17 — product notes

- Cockpit **reads**; mutations stay on owning pages (Links, Keywords, audit actions)
- Period controls shared pattern with GSC/GA overviews (this month / last month / rolling)

---

## Drive / Sheets line — small MVPs after core (18+)

Ship only after 14–17 are usable. Each stage must stay agent-sized. **App remains SoT**; Drive/Sheets are storage + publish surfaces.

### Target end-state (not one stage)

```
Drive/
  {ProjectName}/
    audit/
    techtasks/
    text/
    meta/
    links/
    semantics/
    ...
Sheets (examples):
  semantics/semantics            ← only СЯ (21b)
  links/purchased-links          ← only Links export/working copy (21)
  text/texts                     ← URL + TZ Doc + text Doc (21c)
Master Sheet:
  rows/sections with hyperlinks to the domain Sheets (and key Docs)
  refreshed when user hits “Update index” in the app
```

---

## Stage 18 — Drive project folder (bind + browse)

| Field | Value |
|-------|--------|
| **Owner scope** | Bind a Google Drive folder to a Project; list children; optionally ensure a starter subfolder set |
| **Depends on** | Google OAuth hub; add Drive scopes + reconnect UX; Stage 10 Sheets patterns |
| **Files** | Google hub `drive` adapter; Project `driveFolderId?` (+ connection); FE Project settings + light `/documents` browser |
| **Contracts** | `POST /api/drive/bind`, `GET /api/drive/list?projectId&parentId?`, `POST /api/drive/ensure-tree` with template names (`audit`, `techtasks`, `text`, `links`, …) — template list versioned in code |
| **DoD** | User picks/creates project root folder → app can list folders/files → one-click ensure default subfolders → missing Drive scope triggers reconnect |
| **Security** | OAuth scope is **`drive.file`** (not full `drive`). Create folder in-app, or bind existing via Google Picker only. |
| **Out of scope** | Attach to SitePage/Link, full file manager UX, Master Sheet, editing Docs in-app |

---

## Stage 19 — Drive attachments (link files to entities)

| Field | Value |
|-------|--------|
| **Owner scope** | Attach Drive file refs to app entities (SitePage text/meta doc, Keyword sheet later, Link batch sheet, generic project docs) |
| **Depends on** | Stage 18 |
| **Files** | `DriveAttachment` (or polymorphic attach) schema; APIs attach/detach/list; FE pickers on Page detail + Documents |
| **Contracts** | `id`, `projectId`, `driveFileId`, `mimeType`, `name`, `url`, `role` (`text_source`\|`meta_source`\|`tz`\|`audit`\|`links_sheet`\|`other`), `entityType?`, `entityId?` |
| **DoD** | Attach/detach from UI; Page detail Documents section shows linked Docs; opening uses Google URL; no content sync yet beyond metadata |
| **Out of scope** | Diff site HTML vs Doc body, bidirectional Doc editing, Master Sheet |

---

## Stage 20 — Content reference sync (Doc/Sheet → compare) ✅

| Field | Value |
|-------|--------|
| **Owner scope** | For SitePages with `text_source` / `meta_source` attachments: pull reference fields and compare to latest `SitePageSnapshot` |
| **Depends on** | Stages 14, 19; Drive/Docs or Sheets read via hub |
| **Files** | Worker job `site-page-reference-sync`; table `site_page_references`; FE Content/Meta tabs expected vs live |
| **Contracts** | See parse convention below. Diff = field inequality + hash mismatch. API `POST /api/site-pages/sync-reference` |
| **DoD** | Sync reference → Page detail shows match/mismatch vs last audit; re-audit site still Stage 14 job |
| **Out of scope** | In-app editor, auto-push corrected text to CMS, AI rewrite |

### Stage 20 — parse convention

- **Doc** (`application/vnd.google-apps.document`): Docs API `documents.get(includeTabsContent)` → plain text from tab **TEXT** (fallback: first tab / legacy body); **BRIEF** tab ignored for page compare
- **Sheet** (`application/vnd.google-apps.spreadsheet`): Sheets `values.get` first sheet `A:Z`
- **meta_source Doc:** labeled lines `title:`, `description:`|`meta_description:`, `h1:` (case-insensitive)
- **meta_source Sheet:** header row + optional `url`/`path` match to the site page; single data row if no url column
- **text_source:** collapse whitespace → SHA-256 + 4k excerpt (Doc TEXT tab / Sheet cells joined). Text Editor Push binds `text_source` and enqueues this sync
- Stored on `site_page_references`; match flags computed vs latest snapshot on read

### Stage 20.1 — coverage + template generate

- **Text match:** coverage (`expected` contained in live excerpt) + `textCoveragePct`; hash equality is secondary (`textHashMatch`)
- **Project `contentSelector`:** CSS for main copy (comma list OK, e.g. `h1, .seo-app-content` — all matches joined); empty → default `.seo-app-content`; if none match → `body`. Scopes audit textHash/excerpt (coverage live side)
- **Project-level `meta_source`:** worker falls back to Sheet attached as `entityType=project` when page has no meta attach
- **`POST /api/drive/generate-templates`:** upsert `meta/pages-meta` Sheet (all meta) + create **text-only** Docs under `text/` (no meta header in Doc); OAuth Sheets scope upgraded to read/write (`spreadsheets`) — reconnect Google
- **Auto Drive workspace:** `GET /api/drive/list`, ensure-tree, and generate auto-create project root + `DRIVE_FOLDER_TEMPLATE` if missing/deleted; stale attachments cleared when root is recreated

---

## Stage 21 — Domain Sheet publish (Links) ✅

| Field | Value |
|-------|--------|
| **Owner scope** | Push a **single** domain workbook from app data — **Links** first (`purchased-links` under Drive `links/`) |
| **Depends on** | Stage 10 Sheets adapter; Stage 18 folder; Links domain |
| **Files** | `@seo/shared` sheets schemas; Sheets `clearRange`; `POST /api/sheets/publish-domain`; FE publish on Links + Documents |
| **Contracts** | Mapping v1 = same 7 columns as Links xlsx/CSV (`id,project,category,sourceUrl,targetUrl,expectedAnchor,checkInterval`). Sheet stored as `DriveAttachment` `role=links_sheet` on project. Direction: DB→Sheet. `keywords`/`texts` return 400 until 21b/21c |
| **DoD** | User clicks publish → ensure Drive tree → create/reuse `purchased-links` → clear+overwrite data range → attach `links_sheet` → toast with row count |
| **Out of scope** | Master Sheet, publishing all domains in one click, free-form column mapping UI, worker queue (sync like generate-templates; enqueue later if needed) |

### Stage 21 — product notes

- Idempotent overwrite: `values.clear` then `values.update` from `A1`
- Re-import stays via existing `/api/links/import-sheet` (same headers)
- Cap: 5000 links per publish (same as xlsx export)
- Permission: `project.edit` (Drive/Sheets write surface)

### Stage 21b — Keywords Sheet publish ✅

| Field | Value |
|-------|--------|
| **Owner scope** | Push Keywords catalog → Drive `semantics/semantics` Sheet |
| **Depends on** | Stage 15 Keywords; Stage 18 folder; Stage 21 publish pattern |
| **Files** | `KEYWORDS_DOMAIN_SHEET_*`; role `keywords_sheet`; folder `semantics` in `DRIVE_FOLDER_TEMPLATE`; `publishDomain('keywords')`; Master Semantics wired |
| **Contracts** | Mapping v1 = xlsx headers `id,project,phrase,frequency,segment,locale,priority`. Attach `keywords_sheet` on project |
| **DoD** | Publish from Keywords/Documents → Sheet under `semantics/` → Master Semantics shows linked |
| **Out of scope** | Texts Sheet (21c), Master as SoT |

### Stage 21c — Texts Sheet publish ✅

| Field | Value |
|-------|--------|
| **Owner scope** | Push SitePages → Drive `text/texts` Sheet (URL + TZ Doc + finished text Doc) |
| **Depends on** | Stages 14, 19; Stage 21 publish pattern |
| **Files** | `TEXTS_DOMAIN_SHEET_*`; role `texts_sheet`; `publishDomain('texts')`; Master Texts wired |
| **Contracts** | Mapping v1 = `id,url,path,tzDocUrl,textDocUrl`. `tz` + `text_source` attaches (newest per page). Active pages only |
| **DoD** | Publish from Site pages/Documents → Sheet under `text/` → Master Texts shows linked |
| **Out of scope** | Re-import Texts Sheet → DB, Master as SoT |

---

## Stage 22 — Master index Sheet ✅

| Field | Value |
|-------|--------|
| **Owner scope** | One Master Sheet per project: sections/rows that link to domain Sheets (and key Docs). App button refreshes links/titles from known attachments + publish targets |
| **Depends on** | Stages 18–21 (at least one domain Sheet exists) |
| **Files** | `MASTER_SHEET_*` in `@seo/shared`; Project `masterSheetId`; `POST /api/sheets/refresh-master`; Documents “Update index” |
| **Contracts** | Mapping v4: tabs `Index` + `Project` / `Links` / `Semantics` / `Texts` / `Meta` / `Docs`. Index `sheet` = in-workbook `#gid=` HYPERLINK; section tabs `link` = labeled clickable hyperlink (anchor = name). Light format: frozen bold header, column widths, status tint. Docs cap 50. Missing → `not_published` |
| **DoD** | Ensure/create `master` in Drive root → ensure tabs → clear+overwrite each tab → format → store `masterSheetId` → Open Master in UI |
| **Out of scope** | Using Master as editable SoT, embedding all metrics into Master, complex BI, Master as DriveAttachment role |

### Stage 22 — product notes

- Master Sheet is a **map for humans/SEO workflow**, not a second database
- Semantics / Texts / Links fill from domain sheet attaches; Docs still lists per-page `text_source`
- Recreating Drive root clears `masterSheetId` with stale attachments
- If SEO still edits domain Sheets by hand, decide per-domain whether re-import is supported — default remains DB → Sheet

---

## Stage 23 — Project access + Users/Roles UX

| Field | Value |
|-------|--------|
| **Owner scope** | `project_members`; replace owner-only access with owner \|\| member \|\| admin; Users form assigns projects; Roles form grouped labeled permissions |
| **Depends on** | Auth, Projects, Users, UserRoles |
| **Files** | `project_members` schema/ensure-schema; `project-access.service`; list filters by accessible projects; Users + UserRoles FE; `/api/projects/assignable` |
| **Contracts** | `UserDTO.projectIds` / `projects[]`; create/edit user `projectIds`; assignable = admin all else owned |
| **DoD** | Member sees only assigned (+ owned) projects; assertProjectAccess on domain services; Roles UI groups + i18n + other.admin callout |
| **Out of scope** | Ownership transfer, per-project permission overrides |

## Stage 24 — In-app notifications

| Field | Value |
|-------|--------|
| **Owner scope** | In-app inbox + prefs; emit on link status transition and page reference mismatch to owner + members |
| **Depends on** | Stage 23 membership |
| **Files** | `@seo/shared` notification schemas; notifications + prefs tables; API; worker emit; header bell; `/notifications`; `/settings/notifications` |
| **Contracts** | Types: `link.missing`, `link.anchor_mismatch`, `link.error`, `page.reference_mismatch`. Prefs missing = enabled. Permissions `notification.get` / `notification.edit` |
| **DoD** | Bell badge + list + prefs; transition-only emit; new users work without prefs seed |
| **Out of scope** | Email/Telegram, Socket.IO, per-project prefs, digests |

## Stage 25 — Links health summary ✅

| Field | Value |
|-------|--------|
| **Owner scope** | Extend `GET /api/links/summary` with dofollow / SERP index / category breakdown; Links page health cards beside status strip |
| **Depends on** | Links CRUD + enrichment + categories + donor SERP |
| **Files** | `@seo/shared` `linksSummaryResponseSchema`; `link.repository` aggregations; `link.service` summary; FE `SummaryStrip` / health cards |
| **Contracts** | Response adds `dofollow` / `nofollow` / `dofollowUnknown`, `serpFound` / `serpNotFound` / `serpOther`, `byCategory[{ categoryId, name, color, count }]` (+ null category = uncategorized). Same period/access scope as status counts |
| **DoD** | Links page shows dofollow %, SERP index %, category bars without breaking status chip filters |
| **Out of scope** | Goal entity, Overview page, filters by dofollow/SERP (category click may reuse existing category filter) |

### Stage 25 — product notes

- Status strip stays the primary filter UX; health row is informational (+ optional category filter)
- Period (`7d`/`30d`) and project scope match existing summary rules

---

## Stage 26 — Goals + Project Overview ✅

| Field | Value |
|-------|--------|
| **Owner scope** | Lean `Goal` entity: project checkpoints + monthly ops (`links_purchase`, `texts_publish`) + page targets in Cockpit; `/overview`; `goal.at_risk` / `goal.achieved` notifications |
| **Depends on** | Stage 25 (links aggregates), GSC/GA daily facts, text documents/revisions, Stage 24 notifications |
| **Files** | `@seo/shared` goal schemas + perms; `goals` table; goal repo/mapper/service/routes; progress service; FE `OverviewPage`; Cockpit target strip; worker daily goal tick |
| **Contracts** | Permissions `goal.get|create|edit|remove`. `kind`: `checkpoint` \| `monthly`. `metric`: `gsc_clicks` \| `ga_sessions` \| `links_live` \| `links_purchase` \| `texts_publish` \| `page_clicks` \| `page_position` \| `page_sessions`. `scopeType`: `project` \| `site_page`. Progress API returns `current`, `ratio`, `status` (`active`\|`achieved`\|`at_risk`\|`missed`). Notification types `goal.at_risk`, `goal.achieved`; entity `goal` |
| **DoD** | Create checkpoints + monthly goals; Overview shows live progress; page Cockpit edits one page-scoped target; month-end at-risk / achieved in bell when prefs on |
| **Out of scope** | Content pipeline goals; Goal→todo breakdown; cluster/page-group goals; email/push |

### Stage 26 — product notes

- Overview at `/overview` uses active project (same pattern as `/gsc`, `/links`)
- Checkpoints = achievement tiles; monthly = progress bars with calendar-month period
- `links_purchase` = links `createdAt` in period; `texts_publish` = docs with a `done` revision in period (fallback `status=done` + `updatedAt` in period)
- Daily worker: `daysLeft <= 5` and `current < target` → `goal.at_risk` once per goal/period; cross ≥ target → `goal.achieved` + `achievedAt`
- Not a task tracker

---

## Stage 27 — Period Report (sync → freeze) ✅

| Field | Value |
|-------|--------|
| **Owner scope** | Create a frozen project report from DB after enqueueing GSC+GA sync; list/detail on Overview |
| **Depends on** | Stage 26 goals, Mini GSC/GA sync queues, Links summary |
| **Files** | `@seo/shared` report schemas + perms; `reports` table; report repo/mapper/service/routes; Overview reports UI; Drive template includes `reports` |
| **Contracts** | Permissions `report.get\|create\|remove`. Status `syncing`\|`ready`\|`failed`. Create enqueues GSC/GA only if period metrics were not synced today. `POST /refresh` re-freezes snapshot from DB (+ Drive rewrite). Finalize-on-read freezes snapshot. Not a live Overview |
| **DoD** | Button create report → syncing → ready with frozen KPI/goals/links; list past reports; open detail of snapshot |
| **Out of scope** | Cron auto-weekly, email |

### Stage 27 — product notes

- Report = photo of synced facts + goal progress at finalize time
- Overview stays live; reports never recompute on open
- Drive starter tree includes `reports/` folder

## Stage 27.1 — Drive report export ✅

| Field | Value |
|-------|--------|
| **Owner scope** | Auto-publish report summary Google Doc into project Drive `reports/` when report becomes ready; manual re-publish |
| **Depends on** | Stage 27, Drive bind + Docs adapter |
| **Files** | `reports.drive_file_id` / `drive_url`; `POST /api/reports/publish`; Overview Open in Drive / Save to Drive |
| **Contracts** | On finalize→ready: best-effort `createGoogleDoc` under `reports/` (owner + Drive bound). Publish overwrites existing Doc or recreates. Soft-fail if Drive unbound — report still ready |
| **DoD** | Ready report lands as Doc in Drive `reports/`; detail shows Drive link; retry via Save to Drive |
| **Out of scope** | Master Sheet row for reports; cron auto-weekly |

---

## Parallelism

```
[0–27.1 done]
```

Drive/Sheets MVP line is complete for documented stages.

**UX note:** Documents has one **Update Sheets** action (`POST /api/sheets/sync`) — publishes links + keywords + texts, then refreshes Master. Per-domain `publish-domain` remains as an API for power/automation use, not as separate UI buttons.

---

## Agent rules for future stages

- One stage = one owner scope; no “also add Master Sheet” inside Site pages
- Contracts in `@seo/shared` before consumers
- Drive/Sheets never become the only copy of Links/Keywords/SitePages
- Page groups ≠ Keyword segments ≠ Link categories
- Join cross-domain views by normalized URL, not by merging tables

---

## New entity checklist

1. Zod in `@seo/shared`
2. Drizzle table (dev: push on API start, no migration files)
3. repository → mapper → service → controller → route (+ perms)
4. FE hooks + container page + locales
5. If async work: BullMQ job + worker processor
6. If Google API: adapter only under `integrations/google` (+ worker mirror when needed)
