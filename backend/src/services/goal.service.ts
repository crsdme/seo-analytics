import {
  goalProgressRatio,
  isGoalTargetMet,
  isLowerBetterGoalMetric,
  paginatedMeta,
  rangeForGscPeriod,
  successResponse,
  type CreateGoalPayload,
  type EditGoalPayload,
  type GetGoalsPayload,
  type GetGoalsProgressPayload,
  type GoalProgressItem,
  type GoalProgressStatus,
  type RemoveGoalPayload,
} from '@seo/shared'
import { mapGoalToDTO } from '../mappers/goal.mapper.js'
import * as goalRepo from '../repositories/goal.repository.js'
import { AppError, NotFoundError } from '../utils/errors.js'
import { toListAccess } from '../utils/repo-access.js'
import { cockpitPathVariants, cockpitUrlVariants } from '../utils/site-page-url.js'
import { recordAudit } from './audit-log.service.js'
import { assertProjectAccess, resolveAccessScope } from './project-access.service.js'

function calendarMonthBounds(now = new Date()): { start: Date; end: Date } {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0, 0))
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0, 23, 59, 59, 999))
  return { start, end }
}

function toDateKey(d: Date): string {
  return d.toISOString().slice(0, 10)
}

function resolveWindow(goal: {
  periodStart: Date | null
  periodEnd: Date | null
  kind: string
}): { start: Date; end: Date; startKey: string; endKey: string } {
  if (goal.periodStart && goal.periodEnd) {
    return {
      start: goal.periodStart,
      end: goal.periodEnd,
      startKey: toDateKey(goal.periodStart),
      endKey: toDateKey(goal.periodEnd),
    }
  }
  if (goal.kind === 'monthly') {
    const { start, end } = calendarMonthBounds()
    return { start, end, startKey: toDateKey(start), endKey: toDateKey(end) }
  }
  const range = rangeForGscPeriod('28d')
  return {
    start: new Date(`${range.startDate}T00:00:00.000Z`),
    end: new Date(`${range.endDate}T23:59:59.999Z`),
    startKey: range.startDate,
    endKey: range.endDate,
  }
}

function daysLeft(end: Date | null, now = new Date()): number | null {
  if (!end) return null
  const ms = end.getTime() - now.getTime()
  return Math.max(0, Math.ceil(ms / (24 * 60 * 60 * 1000)))
}

function progressStatus(input: {
  kind: string
  current: number
  target: number
  lowerIsBetter: boolean
  achievedAt: Date | null
  periodEnd: Date | null
  daysLeft: number | null
  now?: Date
}): GoalProgressStatus {
  if (input.achievedAt || isGoalTargetMet(input.current, input.target, input.lowerIsBetter)) {
    return 'achieved'
  }
  const now = input.now ?? new Date()
  const behind = !isGoalTargetMet(input.current, input.target, input.lowerIsBetter)
  if (input.kind === 'monthly' && input.periodEnd && now > input.periodEnd && behind) {
    return 'missed'
  }
  if (input.kind === 'monthly' && input.daysLeft !== null && input.daysLeft <= 5 && behind) {
    return 'at_risk'
  }
  return 'active'
}

async function computeCurrent(goal: {
  projectId: string
  metric: GoalRowMetric
  scopeType: string
  scopeId: string | null
  periodStart: Date | null
  periodEnd: Date | null
  kind: string
}): Promise<number> {
  const window = resolveWindow(goal)

  switch (goal.metric) {
    case 'links_live':
      return goalRepo.countLiveLinks(goal.projectId)
    case 'links_purchase':
      return goalRepo.countPurchasedLinks(goal.projectId, window.start, window.end)
    case 'texts_publish':
      return goalRepo.countTextsPublished(goal.projectId, window.start, window.end)
    case 'gsc_clicks':
      return goalRepo.sumGscClicks(goal.projectId, window.startKey, window.endKey)
    case 'ga_sessions':
      return goalRepo.sumGaSessions(goal.projectId, window.startKey, window.endKey)
    case 'page_clicks':
    case 'page_position':
    case 'page_sessions': {
      if (!goal.scopeId) return 0
      const page = await goalRepo.findSitePage(goal.scopeId)
      if (!page || page.projectId !== goal.projectId) return 0
      if (goal.metric === 'page_sessions') {
        const row = await goalRepo.findPageGaMetrics({
          projectId: goal.projectId,
          period: '28d',
          pagePaths: cockpitPathVariants(page.path),
        })
        return Number(row?.sessions ?? 0)
      }
      const row = await goalRepo.findPageGscMetrics({
        projectId: goal.projectId,
        period: '28d',
        pageUrls: cockpitUrlVariants(page.url),
      })
      if (goal.metric === 'page_clicks') return Number(row?.clicks ?? 0)
      return Number(row?.position ?? 0)
    }
    default:
      return 0
  }
}

type GoalRowMetric =
  | 'gsc_clicks'
  | 'ga_sessions'
  | 'links_live'
  | 'links_purchase'
  | 'texts_publish'
  | 'page_clicks'
  | 'page_position'
  | 'page_sessions'

export async function buildProgressItem(goal: {
  id: string
  projectId: string
  createdBy: string | null
  kind: 'checkpoint' | 'monthly'
  metric: GoalRowMetric
  scopeType: 'project' | 'site_page'
  scopeId: string | null
  targetValue: number
  baselineValue: number | null
  periodStart: Date | null
  periodEnd: Date | null
  title: string | null
  achievedAt: Date | null
  createdAt: Date
  updatedAt: Date
  pagePath?: string | null
  pageUrl?: string | null
}): Promise<GoalProgressItem> {
  const current = await computeCurrent(goal)
  const window = resolveWindow(goal)
  const left = daysLeft(goal.periodEnd ?? (goal.kind === 'monthly' ? window.end : null))
  const lowerIsBetter = isLowerBetterGoalMetric(goal.metric)
  const status = progressStatus({
    kind: goal.kind,
    current,
    target: goal.targetValue,
    lowerIsBetter,
    achievedAt: goal.achievedAt,
    periodEnd: goal.periodEnd ?? (goal.kind === 'monthly' ? window.end : null),
    daysLeft: left,
  })
  const ratio = goalProgressRatio(current, goal.targetValue, lowerIsBetter)
  const dto = mapGoalToDTO(goal)
  return {
    ...dto,
    current,
    ratio,
    status,
    daysLeft: left,
    pagePath: goal.pagePath ?? null,
    pageUrl: goal.pageUrl ?? null,
  }
}

export async function getGoals(userId: string, payload: GetGoalsPayload) {
  if (payload.projectId) await assertProjectAccess(payload.projectId, userId)
  const access = payload.projectId
    ? { all: true as const }
    : toListAccess(await resolveAccessScope(userId))
  const { rows, total } = await goalRepo.listGoals({
    ...access,
    projectId: payload.projectId,
    sitePageId: payload.sitePageId,
    kind: payload.kind,
    scopeType: payload.scopeType,
    page: payload.page,
    limit: payload.limit,
    sort: payload.sort,
  })
  return successResponse({
    items: rows.map(mapGoalToDTO),
    meta: paginatedMeta(payload.page, payload.limit, total),
  })
}

export async function getGoalsProgress(userId: string, payload: GetGoalsProgressPayload) {
  await assertProjectAccess(payload.projectId, userId)
  const rows = await goalRepo.listForProgress({
    projectId: payload.projectId,
    sitePageId: payload.sitePageId,
    kind: payload.kind,
    scopeType: payload.sitePageId ? 'site_page' : payload.scopeType,
  })

  const pageIds = [...new Set(
    rows
      .filter(r => r.scopeType === 'site_page' && r.scopeId)
      .map(r => r.scopeId!),
  )]
  const pages = await goalRepo.findSitePagesByIds(pageIds)
  const pageById = new Map(pages.map(p => [p.id, p]))

  const items = await Promise.all(rows.map((row) => {
    const page = row.scopeId ? pageById.get(row.scopeId) : undefined
    return buildProgressItem({
      ...row,
      pagePath: page?.path ?? null,
      pageUrl: page?.url ?? null,
    })
  }))
  return successResponse({ items })
}

export async function createGoal(userId: string, payload: CreateGoalPayload) {
  await assertProjectAccess(payload.projectId, userId)

  if (payload.scopeType === 'site_page') {
    if (!payload.scopeId) throw new AppError('scopeId required for site_page', 400)
    const page = await goalRepo.findSitePage(payload.scopeId)
    if (!page || page.projectId !== payload.projectId) {
      throw new AppError('Invalid site page for project', 400)
    }
  }

  let periodStart = payload.periodStart ? new Date(payload.periodStart) : null
  let periodEnd = payload.periodEnd ? new Date(payload.periodEnd) : null
  if (payload.kind === 'monthly' && (!periodStart || !periodEnd)) {
    const bounds = calendarMonthBounds()
    periodStart = periodStart ?? bounds.start
    periodEnd = periodEnd ?? bounds.end
  }

  const row = await goalRepo.create({
    projectId: payload.projectId,
    createdBy: userId,
    kind: payload.kind,
    metric: payload.metric,
    scopeType: payload.scopeType,
    scopeId: payload.scopeType === 'site_page' ? payload.scopeId! : null,
    targetValue: payload.targetValue,
    baselineValue: payload.baselineValue ?? null,
    periodStart,
    periodEnd,
    title: payload.title ?? null,
  })

  await recordAudit({
    resourceType: 'goal',
    resourceId: row.id,
    action: 'create',
    before: null,
    after: row,
    createdBy: userId,
  })

  return successResponse(mapGoalToDTO(row), 'Created', 201)
}

export async function editGoal(userId: string, payload: EditGoalPayload) {
  const existing = await goalRepo.findById(payload.id)
  if (!existing) throw new NotFoundError('Goal not found')
  await assertProjectAccess(existing.projectId, userId)

  const row = await goalRepo.update(payload.id, {
    targetValue: payload.targetValue ?? existing.targetValue,
    baselineValue: payload.baselineValue === undefined ? existing.baselineValue : payload.baselineValue,
    periodStart: payload.periodStart === undefined
      ? existing.periodStart
      : payload.periodStart
        ? new Date(payload.periodStart)
        : null,
    periodEnd: payload.periodEnd === undefined
      ? existing.periodEnd
      : payload.periodEnd
        ? new Date(payload.periodEnd)
        : null,
    title: payload.title === undefined ? existing.title : payload.title,
    updatedAt: new Date(),
  })
  if (!row) throw new NotFoundError('Goal not found')

  await recordAudit({
    resourceType: 'goal',
    resourceId: row.id,
    action: 'edit',
    before: existing,
    after: row,
    createdBy: userId,
  })

  return successResponse(mapGoalToDTO(row), 'Updated')
}

export async function removeGoal(userId: string, payload: RemoveGoalPayload) {
  const existing = await goalRepo.findByIds(payload.ids)
  if (existing.length === 0) throw new NotFoundError('Goal not found')
  for (const goal of existing) {
    await assertProjectAccess(goal.projectId, userId)
  }
  const rows = await goalRepo.removeMany(payload.ids)

  for (const row of rows) {
    await recordAudit({
      resourceType: 'goal',
      resourceId: row.id,
      action: 'remove',
      before: row,
      after: null,
      createdBy: userId,
    })
  }

  return successResponse(rows.map(mapGoalToDTO), 'Removed')
}

/** Used by worker / internal: mark achieved when progress crosses target. */
export async function markAchievedIfNeeded(goalId: string, current: number): Promise<boolean> {
  const goal = await goalRepo.findById(goalId)
  if (!goal || goal.achievedAt) return false
  if (!isGoalTargetMet(current, goal.targetValue, isLowerBetterGoalMetric(goal.metric))) return false
  await goalRepo.update(goalId, { achievedAt: new Date(), updatedAt: new Date() })
  return true
}
