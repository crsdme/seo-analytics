import {
  isGaMonthPeriod,
  paginatedMeta,
  rangeForGaPeriod,
  shiftGaMonth,
  successResponse,
  type GaOverviewSummary,
  type GaPeriod,
  type GetGaOverviewPayload,
  type GetGaSyncStatusPayload,
  type SyncGaPayload,
} from '@seo/shared'
import {
  enqueueGaPerformanceSync,
  getGaPerformanceSyncStatus,
} from '../queue/ga-performance.queue.js'
import * as analyticsRepo from '../repositories/analytics.repository.js'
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
  rows: Array<{
    sessions: number
    totalUsers: number
    engagedSessions: number
    engagementRate: number
  }>,
): GaOverviewSummary {
  let sessions = 0
  let totalUsers = 0
  let engagedSessions = 0
  let engagementWeighted = 0

  for (const row of rows) {
    sessions += row.sessions
    totalUsers += row.totalUsers
    engagedSessions += row.engagedSessions
    engagementWeighted += row.engagementRate * row.sessions
  }

  return {
    sessions,
    totalUsers,
    engagedSessions,
    engagementRate: sessions > 0 ? engagementWeighted / sessions : 0,
  }
}

function mapPageRows(
  rows: Array<{
    pagePath: string
    sessions: number
    totalUsers: number
    engagedSessions: number
    engagementRate: number
  }>,
) {
  return rows.map(row => ({
    pagePath: row.pagePath,
    sessions: row.sessions,
    totalUsers: row.totalUsers,
    engagedSessions: row.engagedSessions,
    engagementRate: row.engagementRate,
  }))
}

async function summaryForPeriod(projectId: string, period: GaPeriod) {
  const range = rangeForGaPeriod(period)
  const rows = await analyticsRepo.listDailyInRange({
    projectId,
    startDate: range.startDate,
    endDate: range.endDate,
  })
  return { range, summary: summarize(rows) }
}

export async function getOverview(userId: string, payload: GetGaOverviewPayload) {
  const project = await assertProjectOwner(payload.projectId, userId)
  const period = payload.period
  const { startDate, endDate } = rangeForGaPeriod(period)
  const hasProperty = Boolean(project.gaPropertyId)

  const seriesRows = hasProperty
    ? await analyticsRepo.listDailyInRange({
        projectId: payload.projectId,
        startDate,
        endDate,
      })
    : []

  const pagesResult = hasProperty
    ? await analyticsRepo.listPagesForPeriod({
        projectId: payload.projectId,
        period,
        search: payload.search,
        page: payload.page,
        limit: payload.limit,
        sort: payload.sort,
      })
    : { items: [], total: 0 }

  const topPages = hasProperty
    ? await analyticsRepo.listTopPagesForPeriod({
        projectId: payload.projectId,
        period,
        limit: 10,
      })
    : []

  const summary = summarize(seriesRows)

  let previousSummary: GaOverviewSummary | null = null
  let comparePeriod: GaPeriod | null = null
  let comparePeriodStart: string | null = null
  let comparePeriodEnd: string | null = null
  let compareSummary: GaOverviewSummary | null = null

  if (hasProperty && payload.comparePeriod && payload.comparePeriod !== period) {
    comparePeriod = payload.comparePeriod
    const compared = await summaryForPeriod(payload.projectId, comparePeriod)
    comparePeriodStart = compared.range.startDate
    comparePeriodEnd = compared.range.endDate
    compareSummary = compared.summary
    previousSummary = compared.summary
  }
  else if (hasProperty && isGaMonthPeriod(period)) {
    const prevPeriod = shiftGaMonth(period, -1)
    previousSummary = (await summaryForPeriod(payload.projectId, prevPeriod)).summary
  }

  const pagesSyncedAt = hasProperty
    ? await analyticsRepo.pagesSyncedAtForPeriod(payload.projectId, period)
    : null

  const syncedAt = hasProperty
    ? await analyticsRepo.latestSyncedAt(payload.projectId)
    : null

  const syncState = hasProperty
    ? await getGaPerformanceSyncStatus(payload.projectId, period)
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
      sessions: row.sessions,
      totalUsers: row.totalUsers,
      engagedSessions: row.engagedSessions,
      engagementRate: row.engagementRate,
    })),
    topPages: mapPageRows(topPages),
    pages: mapPageRows(pagesResult.items),
    pagesMeta: paginatedMeta(payload.page, payload.limit, pagesResult.total),
  })
}

export async function syncPerformance(userId: string, payload: SyncGaPayload) {
  const project = await assertProjectOwner(payload.projectId, userId)
  if (!project.gaPropertyId) {
    throw new AppError(
      'Project has no GA4 property — edit project and select Google account + Analytics property',
      400,
    )
  }
  const result = await enqueueGaPerformanceSync(payload.projectId, payload.period)
  return successResponse(
    result,
    result.enqueued ? 'Analytics sync enqueued' : 'Analytics sync already queued',
  )
}

export async function getSyncStatus(userId: string, payload: GetGaSyncStatusPayload) {
  await assertProjectOwner(payload.projectId, userId)
  const state = await getGaPerformanceSyncStatus(payload.projectId, payload.period)
  return successResponse({
    projectId: payload.projectId,
    period: payload.period,
    status: state.status,
    finishedAt: toIso(state.finishedAt),
    error: state.error,
  })
}
