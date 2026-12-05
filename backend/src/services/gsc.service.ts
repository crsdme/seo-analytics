import {
  isGscMonthPeriod,
  paginatedMeta,
  rangeForGscPeriod,
  shiftGscMonth,
  successResponse,
  type GetGscOverviewPayload,
  type GetGscSyncStatusPayload,
  type GscOverviewSummary,
  type GscPeriod,
  type SyncGscPayload,
} from '@seo/shared'
import {
  enqueueGscPerformanceSync,
  getGscPerformanceSyncStatus,
} from '../queue/gsc-performance.queue.js'
import * as gscRepo from '../repositories/gsc.repository.js'
import * as projectRepo from '../repositories/project.repository.js'
import { toIso } from '../utils/dates.js'
import { AppError, ForbiddenError, NotFoundError } from '../utils/errors.js'

async function assertProjectOwner(projectId: string, userId: string) {
  const project = await projectRepo.findProjectById(projectId)
  if (!project) throw new NotFoundError('Project not found')
  if (project.ownerId !== userId) throw new ForbiddenError()
  return project
}

function summarize(
  rows: Array<{ clicks: number; impressions: number; position: number }>,
): GscOverviewSummary {
  let clicks = 0
  let impressions = 0
  let positionWeighted = 0

  for (const row of rows) {
    clicks += row.clicks
    impressions += row.impressions
    positionWeighted += row.position * row.impressions
  }

  return {
    clicks,
    impressions,
    ctr: impressions > 0 ? clicks / impressions : 0,
    position: impressions > 0 ? positionWeighted / impressions : 0,
  }
}

function mapPageRows(
  rows: Array<{
    pageUrl: string
    linkId: string | null
    clicks: number
    impressions: number
    ctr: number
    position: number
  }>,
) {
  return rows.map(row => ({
    pageUrl: row.pageUrl,
    linkId: row.linkId,
    clicks: row.clicks,
    impressions: row.impressions,
    ctr: row.ctr,
    position: row.position,
  }))
}

async function summaryForPeriod(projectId: string, period: GscPeriod) {
  const range = rangeForGscPeriod(period)
  const rows = await gscRepo.listDailyInRange({
    projectId,
    startDate: range.startDate,
    endDate: range.endDate,
  })
  return { range, summary: summarize(rows) }
}

export async function getOverview(userId: string, payload: GetGscOverviewPayload) {
  const project = await assertProjectOwner(payload.projectId, userId)
  const period = payload.period
  const { startDate, endDate } = rangeForGscPeriod(period)
  const hasProperty = Boolean(project.gscPropertyUri)

  const seriesRows = hasProperty
    ? await gscRepo.listDailyInRange({
        projectId: payload.projectId,
        startDate,
        endDate,
      })
    : []

  const pagesResult = hasProperty
    ? await gscRepo.listPagesForPeriod({
        projectId: payload.projectId,
        period,
        search: payload.search,
        page: payload.page,
        limit: payload.limit,
        sort: payload.sort,
      })
    : { items: [], total: 0 }

  const topPages = hasProperty
    ? await gscRepo.listTopPagesForPeriod({
        projectId: payload.projectId,
        period,
        limit: 10,
      })
    : []

  const summary = summarize(seriesRows)

  let previousSummary: GscOverviewSummary | null = null
  let comparePeriod: GscPeriod | null = null
  let comparePeriodStart: string | null = null
  let comparePeriodEnd: string | null = null
  let compareSummary: GscOverviewSummary | null = null

  if (hasProperty && payload.comparePeriod && payload.comparePeriod !== period) {
    comparePeriod = payload.comparePeriod
    const compared = await summaryForPeriod(payload.projectId, comparePeriod)
    comparePeriodStart = compared.range.startDate
    comparePeriodEnd = compared.range.endDate
    compareSummary = compared.summary
    previousSummary = compared.summary
  }
  else if (hasProperty && isGscMonthPeriod(period)) {
    const prevPeriod = shiftGscMonth(period, -1)
    previousSummary = (await summaryForPeriod(payload.projectId, prevPeriod)).summary
  }

  const pagesSyncedAt = hasProperty
    ? await gscRepo.pagesSyncedAtForPeriod(payload.projectId, period)
    : null

  const syncedAt = hasProperty
    ? await gscRepo.latestSyncedAt(payload.projectId)
    : null

  const syncState = hasProperty
    ? await getGscPerformanceSyncStatus(payload.projectId, period)
    : { status: 'idle' as const, finishedAt: null }

  return successResponse({
    projectId: payload.projectId,
    period,
    periodStart: startDate,
    periodEnd: endDate,
    hasProperty,
    syncedAt: toIso(syncedAt),
    pagesSyncedAt: toIso(pagesSyncedAt),
    hasPagesForPeriod: Boolean(pagesSyncedAt),
    syncStatus: syncState.status,
    summary,
    previousSummary,
    comparePeriod,
    comparePeriodStart,
    comparePeriodEnd,
    compareSummary,
    series: seriesRows.map(row => ({
      date: row.date,
      clicks: row.clicks,
      impressions: row.impressions,
      ctr: row.ctr,
      position: row.position,
    })),
    topPages: mapPageRows(topPages),
    pages: mapPageRows(pagesResult.items),
    pagesMeta: paginatedMeta(payload.page, payload.limit, pagesResult.total),
  })
}

export async function syncPerformance(userId: string, payload: SyncGscPayload) {
  const project = await assertProjectOwner(payload.projectId, userId)
  if (!project.gscPropertyUri) {
    throw new AppError(
      'Project has no GSC property — edit project and select Google account + property',
      400,
    )
  }
  const result = await enqueueGscPerformanceSync(payload.projectId, payload.period)
  return successResponse(
    result,
    result.enqueued ? 'GSC sync enqueued' : 'GSC sync already queued',
  )
}

export async function getSyncStatus(userId: string, payload: GetGscSyncStatusPayload) {
  await assertProjectOwner(payload.projectId, userId)
  const state = await getGscPerformanceSyncStatus(payload.projectId, payload.period)
  return successResponse({
    projectId: payload.projectId,
    period: payload.period,
    status: state.status,
    finishedAt: toIso(state.finishedAt),
    error: state.error,
  })
}
