import { and, asc, count, desc, eq, gte, ilike, inArray, lte, type SQL } from 'drizzle-orm'
import { parseSortParam } from '@seo/shared'
import { db } from '../db/client.js'
import { gscPageMetrics, gscPropertyDaily, type GscPageMetricsRow, type GscPropertyDailyRow } from '../db/schema.js'

export async function listDailyInRange(payload: {
  projectId: string
  startDate: string
  endDate: string
}): Promise<GscPropertyDailyRow[]> {
  return db
    .select()
    .from(gscPropertyDaily)
    .where(
      and(
        eq(gscPropertyDaily.projectId, payload.projectId),
        gte(gscPropertyDaily.date, payload.startDate),
        lte(gscPropertyDaily.date, payload.endDate),
      ),
    )
    .orderBy(asc(gscPropertyDaily.date))
}

const PAGE_SORT_COLUMNS = {
  clicks: gscPageMetrics.clicks,
  impressions: gscPageMetrics.impressions,
  ctr: gscPageMetrics.ctr,
  position: gscPageMetrics.position,
} as const

function pageOrderBy(sort?: string) {
  const parsed = parseSortParam(sort)
  const entries = Object.entries(parsed).filter(([key]) => key in PAGE_SORT_COLUMNS)
  if (entries.length === 0) return [desc(gscPageMetrics.clicks)]
  return entries.map(([key, dir]) => {
    const col = PAGE_SORT_COLUMNS[key as keyof typeof PAGE_SORT_COLUMNS]
    return dir === 'asc' ? asc(col) : desc(col)
  })
}

function pagesWhere(payload: {
  projectId: string
  period: string
  search?: string
}): SQL | undefined {
  const conditions = [
    eq(gscPageMetrics.projectId, payload.projectId),
    eq(gscPageMetrics.period, payload.period),
  ]
  if (payload.search) {
    conditions.push(ilike(gscPageMetrics.pageUrl, `%${payload.search}%`))
  }
  return and(...conditions)
}

export async function listPagesForPeriod(payload: {
  projectId: string
  period: string
  search?: string
  page: number
  limit: number
  sort?: string
}): Promise<{ items: GscPageMetricsRow[]; total: number }> {
  const where = pagesWhere(payload)
  const [totalRow] = await db.select({ value: count() }).from(gscPageMetrics).where(where)
  const total = Number(totalRow?.value ?? 0)
  const items = await db
    .select()
    .from(gscPageMetrics)
    .where(where)
    .orderBy(...pageOrderBy(payload.sort))
    .limit(payload.limit)
    .offset((payload.page - 1) * payload.limit)
  return { items, total }
}

export async function listTopPagesForPeriod(payload: {
  projectId: string
  period: string
  limit?: number
}): Promise<GscPageMetricsRow[]> {
  return db
    .select()
    .from(gscPageMetrics)
    .where(
      and(
        eq(gscPageMetrics.projectId, payload.projectId),
        eq(gscPageMetrics.period, payload.period),
      ),
    )
    .orderBy(desc(gscPageMetrics.clicks))
    .limit(payload.limit ?? 10)
}

/** Exact match against candidate pageUrl variants for a single SitePage. */
export async function findPageForPeriod(payload: {
  projectId: string
  period: string
  pageUrls: string[]
}): Promise<GscPageMetricsRow | undefined> {
  if (payload.pageUrls.length === 0) return undefined
  const rows = await db
    .select()
    .from(gscPageMetrics)
    .where(
      and(
        eq(gscPageMetrics.projectId, payload.projectId),
        eq(gscPageMetrics.period, payload.period),
        inArray(gscPageMetrics.pageUrl, payload.pageUrls),
      ),
    )
    .orderBy(desc(gscPageMetrics.clicks))
    .limit(1)
  return rows[0]
}

export async function pagesSyncedAtForPeriod(
  projectId: string,
  period: string,
): Promise<Date | null> {
  const rows = await db
    .select({ syncedAt: gscPageMetrics.syncedAt })
    .from(gscPageMetrics)
    .where(
      and(
        eq(gscPageMetrics.projectId, projectId),
        eq(gscPageMetrics.period, period),
      ),
    )
    .orderBy(desc(gscPageMetrics.syncedAt))
    .limit(1)
  return rows[0]?.syncedAt ?? null
}

export async function latestSyncedAt(projectId: string): Promise<Date | null> {
  const daily = await db
    .select({ date: gscPropertyDaily.date })
    .from(gscPropertyDaily)
    .where(eq(gscPropertyDaily.projectId, projectId))
    .orderBy(desc(gscPropertyDaily.date))
    .limit(1)

  const pages = await db
    .select({ syncedAt: gscPageMetrics.syncedAt })
    .from(gscPageMetrics)
    .where(eq(gscPageMetrics.projectId, projectId))
    .orderBy(desc(gscPageMetrics.syncedAt))
    .limit(1)

  const pageAt = pages[0]?.syncedAt ?? null
  if (pageAt) return pageAt
  if (daily[0]?.date) return new Date(`${daily[0].date}T00:00:00.000Z`)
  return null
}
