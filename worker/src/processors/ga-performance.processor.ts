import {
  GA_ROLLING_PERIODS,
  isGaMonthPeriod,
  rangeForGaPeriod,
  type GaPeriod,
} from '@seo/shared'
import { and, eq, sql } from 'drizzle-orm'
import { db, gaPageMetrics, googleConnections, projects } from '../db/client.js'
import { queryGaReportWithConnection } from '../integrations/google/analytics.js'

const ROW_LIMIT = 25000

function toDateKey(d: Date) {
  return d.toISOString().slice(0, 10)
}

function longDailyRange() {
  const end = new Date()
  end.setUTCDate(end.getUTCDate() - 2)
  const start = new Date(end)
  start.setUTCMonth(start.getUTCMonth() - 16)
  return { startDate: toDateKey(start), endDate: toDateKey(end) }
}

function periodsToSync(requested: GaPeriod): GaPeriod[] {
  const periods: GaPeriod[] = [...GA_ROLLING_PERIODS]
  if (isGaMonthPeriod(requested) && !periods.includes(requested)) {
    periods.push(requested)
  }
  return periods
}

async function fetchAllRows(
  connectionId: string,
  propertyId: string,
  startDate: string,
  endDate: string,
  dimension: 'date' | 'pagePath',
) {
  const rows: Awaited<ReturnType<typeof queryGaReportWithConnection>> = []
  let offset = 0
  for (;;) {
    const batch = await queryGaReportWithConnection(connectionId, {
      propertyId,
      startDate,
      endDate,
      dimension,
      limit: ROW_LIMIT,
      offset,
    })
    rows.push(...batch)
    if (batch.length < ROW_LIMIT) break
    offset += ROW_LIMIT
  }
  return rows
}

async function upsertPropertyDaily(
  projectId: string,
  date: string,
  sessions: number,
  totalUsers: number,
  engagedSessions: number,
  engagementRate: number,
) {
  await db.execute(sql`
    INSERT INTO ga_property_daily (
      project_id, date, sessions, total_users, engaged_sessions, engagement_rate
    )
    VALUES (
      ${projectId}, ${date}, ${sessions}, ${totalUsers}, ${engagedSessions}, ${engagementRate}
    )
    ON CONFLICT (project_id, date)
    DO UPDATE SET
      sessions = EXCLUDED.sessions,
      total_users = EXCLUDED.total_users,
      engaged_sessions = EXCLUDED.engaged_sessions,
      engagement_rate = EXCLUDED.engagement_rate
  `)
}

async function syncPagesForPeriod(
  projectId: string,
  connectionId: string,
  propertyId: string,
  period: GaPeriod,
  now: Date,
) {
  const { startDate, endDate } = rangeForGaPeriod(period)
  const pageRows = await fetchAllRows(
    connectionId,
    propertyId,
    startDate,
    endDate,
    'pagePath',
  )

  await db
    .delete(gaPageMetrics)
    .where(
      and(
        eq(gaPageMetrics.projectId, projectId),
        eq(gaPageMetrics.period, period),
      ),
    )

  for (const row of pageRows) {
    await db.insert(gaPageMetrics).values({
      projectId,
      pagePath: row.key,
      period,
      periodStart: startDate,
      periodEnd: endDate,
      sessions: row.sessions,
      totalUsers: row.totalUsers,
      engagedSessions: row.engagedSessions,
      engagementRate: row.engagementRate,
      syncedAt: now,
    })
  }

  return { period, startDate, endDate, pages: pageRows.length }
}

export async function processGaPerformanceSync(projectId: string, period: GaPeriod = '28d') {
  const projectRows = await db
    .select()
    .from(projects)
    .where(eq(projects.id, projectId))
    .limit(1)
  const project = projectRows[0]
  if (!project) {
    console.warn(`GA perf: project ${projectId} not found`)
    return
  }

  const propertyId = project.gaPropertyId
  if (!propertyId) {
    console.warn(`GA perf: project ${projectId} has no GA4 property`)
    return
  }

  let connectionId = project.googleConnectionId
  if (!connectionId) {
    const fallback = await db
      .select({ id: googleConnections.id })
      .from(googleConnections)
      .where(eq(googleConnections.userId, project.ownerId))
      .limit(1)
    connectionId = fallback[0]?.id ?? null
  }
  if (!connectionId) {
    console.warn(`GA perf: no Google connection for project ${projectId}`)
    return
  }

  const dailyRange = longDailyRange()
  const dailyRows = await fetchAllRows(
    connectionId,
    propertyId,
    dailyRange.startDate,
    dailyRange.endDate,
    'date',
  )

  for (const row of dailyRows) {
    await upsertPropertyDaily(
      projectId,
      row.key,
      row.sessions,
      row.totalUsers,
      row.engagedSessions,
      row.engagementRate,
    )
  }

  const now = new Date()
  const pageResults = []
  for (const syncPeriod of periodsToSync(period)) {
    pageResults.push(
      await syncPagesForPeriod(projectId, connectionId, propertyId, syncPeriod, now),
    )
  }

  const pagesTotal = pageResults.reduce((sum, r) => sum + r.pages, 0)
  console.log(
    `GA perf project ${projectId}: daily=${dailyRows.length} pages=${pagesTotal} periods=${pageResults.map(r => r.period).join(',')}`,
  )
}
