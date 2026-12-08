import {
  paginatedMeta,
  rangeForGscPeriod,
  successResponse,
  type CreateReportPayload,
  type GetReportOnePayload,
  type GetReportsPayload,
  type PublishReportPayload,
  type RefreshReportPayload,
  type RemoveReportPayload,
  type ReportPeriod,
  type ReportSnapshot,
} from '@seo/shared'
import type { ReportRow } from '../db/schema.js'
import { mapReportToDTO } from '../mappers/report.mapper.js'
import { enqueueGaPerformanceSync, getGaPerformanceSyncStatus } from '../queue/ga-performance.queue.js'
import { enqueueGscPerformanceSync, getGscPerformanceSyncStatus } from '../queue/gsc-performance.queue.js'
import * as analyticsRepo from '../repositories/analytics.repository.js'
import * as goalRepo from '../repositories/goal.repository.js'
import * as gscRepo from '../repositories/gsc.repository.js'
import * as linkRepo from '../repositories/link.repository.js'
import * as reportRepo from '../repositories/report.repository.js'
import { AppError, NotFoundError } from '../utils/errors.js'
import { recordAudit } from './audit-log.service.js'
import { ensureProjectDriveWorkspace } from './drive.service.js'
import { buildProgressItem } from './goal.service.js'
import { assertProjectAccess } from './project-access.service.js'
import { refreshMaster } from './sheets.service.js'

async function softRefreshMasterIndex(userId: string, projectId: string) {
  try {
    await refreshMaster(userId, { projectId })
  }
  catch {
    // Index update is best-effort after Drive publish
  }
}

function utcDayKey(d: Date): string {
  return d.toISOString().slice(0, 10)
}

function isSyncedToday(syncedAt: Date | null | undefined): boolean {
  if (!syncedAt) return false
  return utcDayKey(syncedAt) === utcDayKey(new Date())
}

function formatReportPlainText(title: string | null, snapshot: ReportSnapshot): string {
  const lines: string[] = [
    title || `Report ${snapshot.periodStart} – ${snapshot.periodEnd}`,
    `Period: ${snapshot.periodStart} → ${snapshot.periodEnd} (${snapshot.period})`,
    `Frozen at: ${snapshot.frozenAt}`,
    '',
    'KPI',
    `- GSC clicks: ${snapshot.gsc?.clicks ?? '—'}`,
    `- GA sessions: ${snapshot.ga?.sessions ?? '—'}`,
    '',
    'Links',
    `- OK: ${snapshot.links.ok}/${snapshot.links.total}`,
    `- Missing: ${snapshot.links.missing}`,
    `- Error: ${snapshot.links.error}`,
    `- Anchor mismatch: ${snapshot.links.anchorMismatch}`,
    `- Dofollow: ${snapshot.links.dofollow} · Nofollow: ${snapshot.links.nofollow}`,
    `- SERP found: ${snapshot.links.serpFound} · not found: ${snapshot.links.serpNotFound}`,
  ]

  if (snapshot.goals.length > 0) {
    lines.push('', 'Project goals')
    for (const g of snapshot.goals) {
      const label = g.title || g.metric
      lines.push(`- ${label}: ${g.current}/${g.targetValue} (${g.status})`)
    }
  }

  if (snapshot.pageGoals.length > 0) {
    lines.push('', 'Page goals')
    for (const g of snapshot.pageGoals) {
      const label = g.title || g.metric
      lines.push(`- ${g.pagePath || '—'}: ${label} ${g.current}/${g.targetValue} (${g.status})`)
    }
  }

  return lines.join('\n')
}

async function resolveReportsFolder(
  drive: Awaited<ReturnType<typeof ensureProjectDriveWorkspace>>['drive'],
  rootFolderId: string,
  tree: Awaited<ReturnType<typeof ensureProjectDriveWorkspace>>['tree'],
) {
  const fromTree = [...tree.created, ...tree.existing].find(f => f.name === 'reports')
  if (fromTree) return fromTree
  const ensured = await drive.ensureChildFolders(rootFolderId, ['reports'])
  return ensured.created[0] ?? ensured.existing[0] ?? null
}

async function publishReportDoc(userId: string, row: ReportRow): Promise<ReportRow> {
  if (!row.snapshot) throw new AppError('Report snapshot is empty', 400)
  const snapshot = row.snapshot as ReportSnapshot

  const { project, drive, tree, rootFolderId } = await ensureProjectDriveWorkspace(
    userId,
    row.projectId,
  )
  if (!project.driveFolderId) throw new AppError('Project Drive folder is missing', 400)

  const reportsFolder = await resolveReportsFolder(drive, rootFolderId, tree)
  if (!reportsFolder) throw new AppError('Failed to resolve Drive reports/ folder', 500)

  const plain = formatReportPlainText(row.title, snapshot)
  const docName = (row.title || `Report ${row.periodStart} – ${row.periodEnd}`).slice(0, 200)

  let driveFileId = row.driveFileId
  let driveUrl = row.driveUrl

  if (driveFileId) {
    try {
      await drive.overwriteGoogleDocPlainText(driveFileId, plain)
      const fresh = await drive.getFile(driveFileId)
      driveUrl = fresh.webViewLink ?? driveUrl
    }
    catch {
      const doc = await drive.createGoogleDoc(docName, plain, reportsFolder.id)
      driveFileId = doc.id
      driveUrl = doc.webViewLink
    }
  }
  else {
    const doc = await drive.createGoogleDoc(docName, plain, reportsFolder.id)
    driveFileId = doc.id
    driveUrl = doc.webViewLink
  }

  const updated = await reportRepo.update(row.id, {
    driveFileId,
    driveUrl,
    updatedAt: new Date(),
  })
  return updated ?? { ...row, driveFileId, driveUrl }
}

/** Best-effort: ready reports without a Drive Doc get one; failures leave report ready. */
async function maybePublishToDrive(userId: string, row: ReportRow): Promise<ReportRow> {
  if (row.status !== 'ready' || !row.snapshot || row.driveFileId) return row
  try {
    return await publishReportDoc(userId, row)
  }
  catch {
    return row
  }
}

function periodToSince(period: ReportPeriod): Date {
  const days = period === '7d' ? 7 : 28
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000)
}

async function buildSnapshot(projectId: string, period: ReportPeriod): Promise<ReportSnapshot> {
  const range = rangeForGscPeriod(period)
  const since = periodToSince(period)

  const [gscClicks, gaSessions, statusCounts, health, projectGoals, pageGoals] = await Promise.all([
    goalRepo.sumGscClicks(projectId, range.startDate, range.endDate),
    goalRepo.sumGaSessions(projectId, range.startDate, range.endDate),
    linkRepo.summarizeByStatus({ all: true, projectId, since }),
    linkRepo.summarizeHealth({ all: true, projectId, since }),
    goalRepo.listForProgress({ projectId, scopeType: 'project' }),
    goalRepo.listForProgress({ projectId, scopeType: 'site_page' }),
  ])

  const pageIds = [...new Set(
    pageGoals.filter(g => g.scopeId).map(g => g.scopeId!),
  )]
  const pages = await goalRepo.findSitePagesByIds(pageIds)
  const pageById = new Map(pages.map(p => [p.id, p]))

  const unknown = statusCounts.unknown ?? 0
  const missing = statusCounts.missing ?? 0
  const error = statusCounts.error ?? 0
  const anchorMismatch = statusCounts.anchor_mismatch ?? 0
  const ok = statusCounts.ok ?? 0
  const checking = statusCounts.checking ?? 0

  const goalItems = await Promise.all(projectGoals.map(row => buildProgressItem(row)))
  const pageGoalItems = await Promise.all(pageGoals.map((row) => {
    const page = row.scopeId ? pageById.get(row.scopeId) : undefined
    return buildProgressItem({
      ...row,
      pagePath: page?.path ?? null,
      pageUrl: page?.url ?? null,
    })
  }))

  // Weighted avg position/ctr approximations from daily would need more joins;
  // MVP stores period totals we already sum for goals (clicks/sessions).
  return {
    period,
    periodStart: range.startDate,
    periodEnd: range.endDate,
    frozenAt: new Date().toISOString(),
    gsc: {
      clicks: gscClicks,
    },
    ga: {
      sessions: gaSessions,
    },
    links: {
      total: unknown + missing + error + anchorMismatch + ok + checking,
      ok,
      missing,
      error,
      anchorMismatch,
      unknown,
      checking,
      dofollow: health.dofollow,
      nofollow: health.nofollow,
      dofollowUnknown: health.dofollowUnknown,
      serpFound: health.serpFound,
      serpNotFound: health.serpNotFound,
      serpOther: health.serpOther,
    },
    goals: goalItems,
    pageGoals: pageGoalItems,
  }
}

async function tryFinalize(userId: string, row: ReportRow | undefined) {
  if (!row || row.status !== 'syncing') return row

  const [gsc, ga] = await Promise.all([
    getGscPerformanceSyncStatus(row.projectId, row.period),
    getGaPerformanceSyncStatus(row.projectId, row.period),
  ])

  const busy = (s: typeof gsc.status) => s === 'waiting' || s === 'active'
  if (busy(gsc.status) || busy(ga.status)) return row

  const errors: string[] = []
  if (gsc.status === 'failed' && gsc.error) errors.push(`GSC: ${gsc.error}`)
  if (ga.status === 'failed' && ga.error) errors.push(`GA: ${ga.error}`)

  try {
    const snapshot = await buildSnapshot(row.projectId, row.period)
    const updated = await reportRepo.update(row.id, {
      status: errors.length ? 'failed' : 'ready',
      syncError: errors.length ? errors.join('; ') : null,
      snapshot,
      readyAt: new Date(),
      updatedAt: new Date(),
    })
    const next = updated ?? row
    if (next.status !== 'ready') return next
    return await maybePublishToDrive(userId, next)
  }
  catch (err) {
    const message = err instanceof Error ? err.message : 'Snapshot failed'
    const updated = await reportRepo.update(row.id, {
      status: 'failed',
      syncError: message,
      updatedAt: new Date(),
    })
    return updated ?? row
  }
}

export async function getReports(userId: string, payload: GetReportsPayload) {
  await assertProjectAccess(payload.projectId, userId)
  const { rows, total } = await reportRepo.listReports({
    projectId: payload.projectId,
    page: payload.page,
    limit: payload.limit,
    sort: payload.sort,
  })

  const finalized = await Promise.all(rows.map(async (row) => {
    if (row.status === 'syncing') {
      return (await tryFinalize(userId, row)) ?? row
    }
    return row
  }))

  return successResponse({
    items: finalized.map(mapReportToDTO),
    meta: paginatedMeta(payload.page, payload.limit, total),
  })
}

export async function getReportOne(userId: string, payload: GetReportOnePayload) {
  const existing = await reportRepo.findById(payload.id)
  if (!existing) throw new NotFoundError('Report not found')
  await assertProjectAccess(existing.projectId, userId)
  const row = (await tryFinalize(userId, existing)) ?? existing
  return successResponse(mapReportToDTO(row))
}

export async function createReport(userId: string, payload: CreateReportPayload) {
  await assertProjectAccess(payload.projectId, userId)
  const period = payload.period
  const range = rangeForGscPeriod(period)

  const [gscSyncedAt, gaSyncedAt] = await Promise.all([
    gscRepo.pagesSyncedAtForPeriod(payload.projectId, period),
    analyticsRepo.pagesSyncedAtForPeriod(payload.projectId, period),
  ])

  const syncJobs: Promise<unknown>[] = []
  if (!isSyncedToday(gscSyncedAt)) {
    syncJobs.push(enqueueGscPerformanceSync(payload.projectId, period))
  }
  if (!isSyncedToday(gaSyncedAt)) {
    syncJobs.push(enqueueGaPerformanceSync(payload.projectId, period))
  }
  if (syncJobs.length > 0) await Promise.all(syncJobs)

  const row = await reportRepo.create({
    projectId: payload.projectId,
    createdBy: userId,
    period,
    periodStart: range.startDate,
    periodEnd: range.endDate,
    status: 'syncing',
    title: payload.title ?? null,
  })

  await recordAudit({
    resourceType: 'report',
    resourceId: row.id,
    action: 'create',
    before: null,
    after: row,
    createdBy: userId,
  })

  // If syncs skipped (fresh today) or already idle — finalize immediately (+ Drive)
  const finalized = (await tryFinalize(userId, row)) ?? row
  return successResponse(mapReportToDTO(finalized), 'Created', 201)
}

/** Re-freeze from current DB (missed link, goal edit, etc.) and refresh Drive Doc if present. */
export async function refreshReport(userId: string, payload: RefreshReportPayload) {
  const existing = await reportRepo.findById(payload.id)
  if (!existing) throw new NotFoundError('Report not found')
  await assertProjectAccess(existing.projectId, userId)

  if (existing.status === 'syncing') {
    throw new AppError('Report is still syncing', 400)
  }

  const snapshot = await buildSnapshot(existing.projectId, existing.period)
  const updated = await reportRepo.update(existing.id, {
    status: 'ready',
    syncError: null,
    snapshot,
    readyAt: new Date(),
    updatedAt: new Date(),
  })
  let row = updated ?? { ...existing, status: 'ready' as const, syncError: null, snapshot }

  if (row.driveFileId) {
    try {
      row = await publishReportDoc(userId, row)
    }
    catch {
      // Keep refreshed DB snapshot even if Drive rewrite fails.
    }
  }
  else {
    row = await maybePublishToDrive(userId, row)
  }

  await recordAudit({
    resourceType: 'report',
    resourceId: row.id,
    action: 'edit',
    before: existing,
    after: row,
    createdBy: userId,
  })
  if (row.driveUrl) await softRefreshMasterIndex(userId, row.projectId)
  return successResponse(mapReportToDTO(row))
}

export async function publishReport(userId: string, payload: PublishReportPayload) {
  const existing = await reportRepo.findById(payload.id)
  if (!existing) throw new NotFoundError('Report not found')
  await assertProjectAccess(existing.projectId, userId)

  let row = existing
  if (row.status === 'syncing') {
    row = (await tryFinalize(userId, row)) ?? row
  }
  if (row.status !== 'ready' || !row.snapshot) {
    throw new AppError('Report must be ready before Drive publish', 400)
  }

  const published = await publishReportDoc(userId, row)
  await recordAudit({
    resourceType: 'report',
    resourceId: published.id,
    action: 'edit',
    before: existing,
    after: published,
    createdBy: userId,
  })
  if (published.driveUrl) await softRefreshMasterIndex(userId, published.projectId)
  return successResponse(mapReportToDTO(published))
}

export async function removeReport(userId: string, payload: RemoveReportPayload) {
  const existing = await reportRepo.findByIds(payload.ids)
  if (existing.length === 0) throw new NotFoundError('Report not found')
  for (const report of existing) {
    await assertProjectAccess(report.projectId, userId)
  }
  const rows = await reportRepo.removeMany(payload.ids)
  for (const row of rows) {
    await recordAudit({
      resourceType: 'report',
      resourceId: row.id,
      action: 'remove',
      before: row,
      after: null,
      createdBy: userId,
    })
  }
  return successResponse(rows.map(mapReportToDTO), 'Removed')
}
