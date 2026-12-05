import { and, asc, count, desc, eq, gte, ilike, inArray, lte, type SQL } from 'drizzle-orm'
import { parseSortParam } from '@seo/shared'
import { db } from '../db/client.js'
import {
  gaPageMetrics,
  gaPropertyDaily,
  type GaPageMetricsRow,
  type GaPropertyDailyRow,
} from '../db/schema.js'

export async function listDailyInRange(payload: {
  projectId: string
  startDate: string
  endDate: string
}): Promise<GaPropertyDailyRow[]> {
  return db
    .select()
    .from(gaPropertyDaily)
    .where(
      and(
        eq(gaPropertyDaily.projectId, payload.projectId),
        gte(gaPropertyDaily.date, payload.startDate),
        lte(gaPropertyDaily.date, payload.endDate),
      ),
    )
    .orderBy(asc(gaPropertyDaily.date))
}

const PAGE_SORT_COLUMNS = {
  sessions: gaPageMetrics.sessions,
  totalUsers: gaPageMetrics.totalUsers,
  engagedSessions: gaPageMetrics.engagedSessions,
  engagementRate: gaPageMetrics.engagementRate,
} as const

function pageOrderBy(sort?: string) {
  const parsed = parseSortParam(sort)
  const entries = Object.entries(parsed).filter(([key]) => key in PAGE_SORT_COLUMNS)
  if (entries.length === 0) return [desc(gaPageMetrics.sessions)]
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
    eq(gaPageMetrics.projectId, payload.projectId),
    eq(gaPageMetrics.period, payload.period),
  ]
  if (payload.search) {
    conditions.push(ilike(gaPageMetrics.pagePath, `%${payload.search}%`))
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
}): Promise<{ items: GaPageMetricsRow[]; total: number }> {
  const where = pagesWhere(payload)
  const [totalRow] = await db.select({ value: count() }).from(gaPageMetrics).where(where)
  const total = Number(totalRow?.value ?? 0)
  const items = await db
    .select()
    .from(gaPageMetrics)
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
}): Promise<GaPageMetricsRow[]> {
  return db
    .select()
    .from(gaPageMetrics)
    .where(
      and(
        eq(gaPageMetrics.projectId, payload.projectId),
        eq(gaPageMetrics.period, payload.period),
      ),
    )
    .orderBy(desc(gaPageMetrics.sessions))
    .limit(payload.limit ?? 10)
}

/** Exact match against candidate pagePath variants for a single SitePage. */
export async function findPageForPeriod(payload: {
  projectId: string
  period: string
  pagePaths: string[]
}): Promise<GaPageMetricsRow | undefined> {
  if (payload.pagePaths.length === 0) return undefined
  const rows = await db
    .select()
    .from(gaPageMetrics)
    .where(
      and(
        eq(gaPageMetrics.projectId, payload.projectId),
        eq(gaPageMetrics.period, payload.period),
        inArray(gaPageMetrics.pagePath, payload.pagePaths),
      ),
    )
    .orderBy(desc(gaPageMetrics.sessions))
    .limit(1)
  return rows[0]
}

export async function pagesSyncedAtForPeriod(
  projectId: string,
  period: string,
): Promise<Date | null> {
  const rows = await db
    .select({ syncedAt: gaPageMetrics.syncedAt })
    .from(gaPageMetrics)
    .where(
      and(
        eq(gaPageMetrics.projectId, projectId),
        eq(gaPageMetrics.period, period),
      ),
    )
    .orderBy(desc(gaPageMetrics.syncedAt))
    .limit(1)
  return rows[0]?.syncedAt ?? null
}

export async function latestSyncedAt(projectId: string): Promise<Date | null> {
  const daily = await db
    .select({ date: gaPropertyDaily.date })
    .from(gaPropertyDaily)
    .where(eq(gaPropertyDaily.projectId, projectId))
    .orderBy(desc(gaPropertyDaily.date))
    .limit(1)

  const pages = await db
    .select({ syncedAt: gaPageMetrics.syncedAt })
    .from(gaPageMetrics)
    .where(eq(gaPageMetrics.projectId, projectId))
    .orderBy(desc(gaPageMetrics.syncedAt))
    .limit(1)

  const pageAt = pages[0]?.syncedAt ?? null
  if (pageAt) return pageAt
  if (daily[0]?.date) return new Date(`${daily[0].date}T00:00:00.000Z`)
  return null
}
