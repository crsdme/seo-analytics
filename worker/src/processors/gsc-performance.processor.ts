import {
  GSC_ROLLING_PERIODS,
  isGscMonthPeriod,
  rangeForGscPeriod,
  type GscPeriod,
} from '@seo/shared'
import { and, eq, sql } from 'drizzle-orm'
import { db, googleConnections, gscPageMetrics, links, projects } from '../db/client.js'
import { querySearchAnalyticsWithConnection } from '../integrations/google/gsc.js'
import { normalizeUrl } from '../lib/url.js'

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

function periodsToSync(requested: GscPeriod): GscPeriod[] {
  const periods: GscPeriod[] = [...GSC_ROLLING_PERIODS]
  if (isGscMonthPeriod(requested) && !periods.includes(requested)) {
    periods.push(requested)
  }
  return periods
}

function pageKey(raw: string): string | null {
  const normalized = normalizeUrl(raw)
  if (!normalized) return null
  try {
    const url = new URL(normalized)
    url.hostname = url.hostname.toLowerCase().replace(/^www\./, '')
    url.protocol = url.protocol.toLowerCase()
    return url.href
  }
  catch {
    return normalized.toLowerCase()
  }
}

async function fetchAllRows(
  connectionId: string,
  siteUrl: string,
  startDate: string,
  endDate: string,
  dimensions: Array<'page' | 'date'>,
) {
  const rows: Awaited<ReturnType<typeof querySearchAnalyticsWithConnection>> = []
  let startRow = 0
  for (;;) {
    const batch = await querySearchAnalyticsWithConnection(connectionId, {
      siteUrl,
      startDate,
      endDate,
      dimensions,
      startRow,
      rowLimit: ROW_LIMIT,
    })
    rows.push(...batch)
    if (batch.length < ROW_LIMIT) break
    startRow += ROW_LIMIT
  }
  return rows
}

async function upsertPropertyDaily(
  projectId: string,
  date: string,
  clicks: number,
  impressions: number,
  ctr: number,
  position: number,
) {
  await db.execute(sql`
    INSERT INTO gsc_property_daily (project_id, date, clicks, impressions, ctr, position)
    VALUES (${projectId}, ${date}, ${clicks}, ${impressions}, ${ctr}, ${position})
    ON CONFLICT (project_id, date)
    DO UPDATE SET
      clicks = EXCLUDED.clicks,
      impressions = EXCLUDED.impressions,
      ctr = EXCLUDED.ctr,
      position = EXCLUDED.position
  `)
}

async function syncPagesForPeriod(
  projectId: string,
  connectionId: string,
  propertyUri: string,
  period: GscPeriod,
  linkByPage: Map<string, string>,
  now: Date,
  updateLinks: boolean,
) {
  const { startDate, endDate } = rangeForGscPeriod(period)
  const pageRows = await fetchAllRows(
    connectionId,
    propertyUri,
    startDate,
    endDate,
    ['page'],
  )

  await db
    .delete(gscPageMetrics)
    .where(
      and(
        eq(gscPageMetrics.projectId, projectId),
        eq(gscPageMetrics.period, period),
      ),
    )

  let matched = 0
  for (const row of pageRows) {
    const key = pageKey(row.key)
    const linkId = key ? (linkByPage.get(key) ?? null) : null
    if (linkId) matched += 1

    await db.insert(gscPageMetrics).values({
      projectId,
      linkId,
      pageUrl: row.key,
      period,
      periodStart: startDate,
      periodEnd: endDate,
      clicks: Math.round(row.clicks),
      impressions: Math.round(row.impressions),
      ctr: row.ctr,
      position: row.position,
      syncedAt: now,
    })

    if (updateLinks && linkId) {
      await db
        .update(links)
        .set({
          gscClicks: Math.round(row.clicks),
          gscImpressions: Math.round(row.impressions),
          gscCtr: row.ctr,
          gscPosition: row.position,
          gscPerfSyncedAt: now,
          updatedAt: now,
        })
        .where(eq(links.id, linkId))
    }
  }

  return { period, startDate, endDate, pages: pageRows.length, matched }
}

export async function processGscPerformanceSync(projectId: string, period: GscPeriod = '28d') {
  const projectRows = await db
    .select()
    .from(projects)
    .where(eq(projects.id, projectId))
    .limit(1)
  const project = projectRows[0]
  if (!project) {
    console.warn(`GSC perf: project ${projectId} not found`)
    return
  }

  const propertyUri = project.gscPropertyUri
  if (!propertyUri) {
    console.warn(`GSC perf: project ${projectId} has no GSC property`)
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
    console.warn(`GSC perf: no Google connection for project ${projectId}`)
    return
  }

  const dailyRange = longDailyRange()
  const dailyRows = await fetchAllRows(
    connectionId,
    propertyUri,
    dailyRange.startDate,
    dailyRange.endDate,
    ['date'],
  )

  for (const row of dailyRows) {
    await upsertPropertyDaily(
      projectId,
      row.key,
      Math.round(row.clicks),
      Math.round(row.impressions),
      row.ctr,
      row.position,
    )
  }

  const projectLinks = await db
    .select({ id: links.id, targetUrl: links.targetUrl })
    .from(links)
    .where(eq(links.projectId, projectId))

  const linkByPage = new Map<string, string>()
  for (const link of projectLinks) {
    const key = pageKey(link.targetUrl)
    if (key) linkByPage.set(key, link.id)
  }

  const now = new Date()
  const syncPeriods = periodsToSync(period)
  const pageResults = []
  for (const syncPeriod of syncPeriods) {
    // Link-level GSC fields use the longest rolling window (12m)
    const updateLinks = syncPeriod === '12m'
    pageResults.push(
      await syncPagesForPeriod(
        projectId,
        connectionId,
        propertyUri,
        syncPeriod,
        linkByPage,
        now,
        updateLinks,
      ),
    )
  }

  const pagesTotal = pageResults.reduce((sum, r) => sum + r.pages, 0)
  const matchedTotal = pageResults.reduce((sum, r) => sum + r.matched, 0)
  console.log(
    `GSC perf project ${projectId}: daily=${dailyRows.length} pages=${pagesTotal} matched=${matchedTotal} periods=${pageResults.map(r => r.period).join(',')}`,
  )
}
