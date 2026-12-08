import {
  isGscMonthPeriod,
  paginatedMeta,
  rangeForGscPeriod,
  shiftGscMonth,
  successResponse,
  type ArchiveSitePagesPayload,
  type AssignSitePageGroupsPayload,
  type AuditSitePagesPayload,
  type CreateSitePageKeywordPayload,
  type CreateSitePagePayload,
  type EditSitePageKeywordPayload,
  type EditSitePagePayload,
  type GetSitePageCockpitPayload,
  type GetSitePagePayload,
  type GetSitePageSnapshotsPayload,
  type GetSitePagesPayload,
  type GetSitemapImportJobPayload,
  type GscOverviewSummary,
  type GaOverviewSummary,
  type GscPeriod,
  type ImportSitemapPayload,
  type ImportSitePageUrlsPayload,
  type RemoveSitePageKeywordPayload,
  type RemoveSitePagePayload,
  type RestoreSitePagesPayload,
  type SyncSitePageReferencesPayload,
} from '@seo/shared'
import { mapLinkToDTO } from '../mappers/link.mapper.js'
import {
  mapSitePageDetailToDTO,
  mapSitePageKeywordToDTO,
  mapSitePageSnapshotToDTO,
  mapSitePageToDTO,
  mapSitemapImportJobToDTO,
} from '../mappers/site-page.mapper.js'
import { enqueueSitePageAudits } from '../queue/site-page-audit.queue.js'
import { enqueueSitePageReferenceSyncs } from '../queue/site-page-reference-sync.queue.js'
import { enqueueSitemapImport } from '../queue/sitemap-import.queue.js'
import * as analyticsRepo from '../repositories/analytics.repository.js'
import * as gscRepo from '../repositories/gsc.repository.js'
import * as keywordRepo from '../repositories/keyword.repository.js'
import * as linkRepo from '../repositories/link.repository.js'
import * as groupRepo from '../repositories/page-group.repository.js'
import * as sitePageRepo from '../repositories/site-page.repository.js'
import * as textDocRepo from '../repositories/text-document.repository.js'
import { toIso } from '../utils/dates.js'
import { AppError, NotFoundError } from '../utils/errors.js'
import { toListAccess } from '../utils/repo-access.js'
import { assertProjectAccess, resolveAccessScope } from './project-access.service.js'
import {
  cockpitPathVariants,
  cockpitUrlVariants,
  defaultSitemapUrl,
  hostnameMatchesDomain,
  normalizeSitePageUrl,
} from '../utils/site-page-url.js'
import { recordAudit } from './audit-log.service.js'

async function assertProjectOwner(projectId: string, userId: string) {
  return assertProjectAccess(projectId, userId)
}

async function assertPageOwner(pageId: string, userId: string) {
  const page = await sitePageRepo.findById(pageId)
  if (!page) throw new NotFoundError('Site page not found')
  await assertProjectOwner(page.projectId, userId)
  return page
}

async function assertGroupsInProject(groupIds: string[] | undefined, projectId: string) {
  const ids = [...new Set(groupIds ?? [])]
  if (ids.length === 0) return []
  const rows = await groupRepo.findByIds(ids)
  if (rows.length !== ids.length || rows.some(r => r.projectId !== projectId)) {
    throw new AppError('Group not found in project', 400)
  }
  return rows
}

export async function getSitePages(userId: string, payload: GetSitePagesPayload) {
  if (payload.projectId) await assertProjectOwner(payload.projectId, userId)
  const access = payload.projectId
    ? { all: true as const }
    : toListAccess(await resolveAccessScope(userId))
  const { rows, total } = await sitePageRepo.listPages({
    ...access,
    projectId: payload.projectId,
    groupId: payload.groupId,
    withoutGroup: payload.withoutGroup,
    neverAudited: payload.neverAudited,
    archived: payload.archived,
    source: payload.source,
    page: payload.page,
    limit: payload.limit,
    search: payload.search,
    sort: payload.sort,
  })
  return successResponse({
    items: rows.map(mapSitePageToDTO),
    meta: paginatedMeta(payload.page, payload.limit, total),
  })
}

export async function getSitePage(userId: string, payload: GetSitePagePayload) {
  const page = await assertPageOwner(payload.id, userId)
  const [keywords, latestSnapshot, reference, textDocument] = await Promise.all([
    sitePageRepo.listKeywords(page.id),
    sitePageRepo.findLatestSnapshot(page.id),
    sitePageRepo.findReference(page.id),
    textDocRepo.findBySitePageId(page.id),
  ])
  return successResponse(
    mapSitePageDetailToDTO({
      page,
      keywords,
      latestSnapshot: latestSnapshot ?? null,
      reference: reference ?? null,
      textDocument: textDocument ?? null,
    }),
  )
}

export async function createSitePage(userId: string, payload: CreateSitePagePayload) {
  const project = await assertProjectOwner(payload.projectId, userId)
  const normalized = normalizeSitePageUrl(payload.url)
  if (!normalized) throw new AppError('Invalid URL', 400)
  if (!hostnameMatchesDomain(normalized.url, project.domain)) {
    throw new AppError('URL must belong to the project domain', 400)
  }
  await assertGroupsInProject(payload.groupIds, project.id)

  const existing = await sitePageRepo.findByProjectAndPath(project.id, normalized.path)
  if (existing) throw new AppError('Page with this path already exists', 400)

  const row = await sitePageRepo.create({
    projectId: project.id,
    url: normalized.url,
    path: normalized.path,
    source: 'manual',
  })
  await sitePageRepo.setPageGroups(row.id, payload.groupIds ?? [])

  await recordAudit({
    resourceType: 'site-page',
    resourceId: row.id,
    action: 'create',
    before: null,
    after: row,
    createdBy: userId,
  })

  const detail = await sitePageRepo.findById(row.id)
  return successResponse(mapSitePageToDTO(detail!), 'Created', 201)
}

export async function editSitePage(userId: string, payload: EditSitePagePayload) {
  const existing = await assertPageOwner(payload.id, userId)
  const project = await assertProjectOwner(existing.projectId, userId)

  let url = existing.url
  let path = existing.path
  if (payload.url) {
    const normalized = normalizeSitePageUrl(payload.url)
    if (!normalized) throw new AppError('Invalid URL', 400)
    if (!hostnameMatchesDomain(normalized.url, project.domain)) {
      throw new AppError('URL must belong to the project domain', 400)
    }
    if (normalized.path !== existing.path) {
      const clash = await sitePageRepo.findByProjectAndPath(project.id, normalized.path)
      if (clash && clash.id !== existing.id) {
        throw new AppError('Page with this path already exists', 400)
      }
    }
    url = normalized.url
    path = normalized.path
  }

  if (payload.groupIds !== undefined) {
    await assertGroupsInProject(payload.groupIds, project.id)
  }

  const row = await sitePageRepo.update(payload.id, {
    url,
    path,
    updatedAt: new Date(),
  })
  if (!row) throw new NotFoundError('Site page not found')
  if (payload.groupIds !== undefined) {
    await sitePageRepo.setPageGroups(row.id, payload.groupIds)
  }

  await recordAudit({
    resourceType: 'site-page',
    resourceId: row.id,
    action: 'edit',
    before: existing,
    after: row,
    createdBy: userId,
  })

  const detail = await sitePageRepo.findById(row.id)
  return successResponse(mapSitePageToDTO(detail!), 'Updated')
}

export async function assignGroups(userId: string, payload: AssignSitePageGroupsPayload) {
  const existing = await sitePageRepo.findByIds(payload.ids)
  if (existing.length === 0) throw new NotFoundError('Site page not found')
  const projectIds = [...new Set(existing.map(p => p.projectId))]
  for (const projectId of projectIds) {
    await assertProjectOwner(projectId, userId)
    await assertGroupsInProject(payload.groupIds, projectId)
  }

  for (const page of existing) {
    if (payload.mode === 'set') {
      await sitePageRepo.setPageGroups(page.id, payload.groupIds)
    }
    else if (payload.mode === 'add') {
      await sitePageRepo.addPageGroups(page.id, payload.groupIds)
    }
    else {
      await sitePageRepo.removePageGroups(page.id, payload.groupIds)
    }
  }

  return successResponse({ updated: existing.length }, 'Updated')
}

export async function archiveSitePages(userId: string, payload: ArchiveSitePagesPayload) {
  const existing = await sitePageRepo.findByIds(payload.ids)
  if (existing.length === 0) throw new NotFoundError('Site page not found')
  for (const page of existing) {
    await assertProjectOwner(page.projectId, userId)
  }
  const rows = await sitePageRepo.archiveMany(payload.ids)
  return successResponse({ archived: rows.length }, 'Archived')
}

export async function restoreSitePages(userId: string, payload: RestoreSitePagesPayload) {
  const existing = await sitePageRepo.findByIds(payload.ids)
  if (existing.length === 0) throw new NotFoundError('Site page not found')
  for (const page of existing) {
    await assertProjectOwner(page.projectId, userId)
  }
  const rows = await sitePageRepo.restoreMany(payload.ids)
  return successResponse({ restored: rows.length }, 'Restored')
}

export async function removeSitePages(userId: string, payload: RemoveSitePagePayload) {
  const existing = await sitePageRepo.findByIds(payload.ids)
  if (existing.length === 0) throw new NotFoundError('Site page not found')
  for (const page of existing) {
    await assertProjectOwner(page.projectId, userId)
  }
  const rows = await sitePageRepo.removeMany(payload.ids)
  for (const row of rows) {
    await recordAudit({
      resourceType: 'site-page',
      resourceId: row.id,
      action: 'remove',
      before: row,
      after: null,
      createdBy: userId,
    })
  }
  return successResponse(rows.map(r => ({ id: r.id })), 'Removed')
}

export async function importSitemap(userId: string, payload: ImportSitemapPayload) {
  const project = await assertProjectOwner(payload.projectId, userId)
  await assertGroupsInProject(payload.groupIds, project.id)
  const sitemapUrl = payload.sitemapUrl ?? defaultSitemapUrl(project.domain)
  const job = await sitePageRepo.createImportJob({
    projectId: project.id,
    userId,
    status: 'pending',
    sitemapUrl,
    groupIds: payload.groupIds ?? [],
  })
  await enqueueSitemapImport(job.id)
  return successResponse(mapSitemapImportJobToDTO(job), 'Queued', 202)
}

export async function getSitemapImportJob(userId: string, payload: GetSitemapImportJobPayload) {
  const job = await sitePageRepo.findImportJobById(payload.id)
  if (!job) throw new NotFoundError('Import job not found')
  await assertProjectOwner(job.projectId, userId)
  return successResponse(mapSitemapImportJobToDTO(job))
}

export async function importUrls(userId: string, payload: ImportSitePageUrlsPayload) {
  const project = await assertProjectOwner(payload.projectId, userId)
  await assertGroupsInProject(payload.groupIds, project.id)

  const inserts = []
  for (const raw of payload.urls) {
    const normalized = normalizeSitePageUrl(raw)
    if (!normalized) continue
    if (!hostnameMatchesDomain(normalized.url, project.domain)) continue
    inserts.push({
      projectId: project.id,
      url: normalized.url,
      path: normalized.path,
      source: 'manual' as const,
    })
  }

  if (inserts.length === 0) {
    throw new AppError('No valid URLs for this project domain', 400)
  }

  const { imported, ids } = await sitePageRepo.upsertMany(inserts)
  const groupIds = payload.groupIds ?? []
  if (groupIds.length > 0) {
    // Prefer newly inserted ids; also attach to already-existing URLs in this batch.
    const existing = await sitePageRepo.findByProjectAndPaths(
      project.id,
      inserts.map(row => row.path),
    )
    const allIds = [...new Set([...ids, ...existing.map(row => row.id)])]
    for (const id of allIds) {
      await sitePageRepo.addPageGroups(id, groupIds)
    }
  }
  return successResponse({ imported, skipped: inserts.length - imported }, 'Imported')
}

export async function auditSitePages(userId: string, payload: AuditSitePagesPayload) {
  const existing = await sitePageRepo.findByIds(payload.ids)
  if (existing.length === 0) throw new NotFoundError('Site page not found')
  for (const page of existing) {
    await assertProjectOwner(page.projectId, userId)
  }
  await enqueueSitePageAudits(existing.map(p => p.id))
  return successResponse({ queued: existing.length }, 'Queued', 202)
}

export async function syncSitePageReferences(userId: string, payload: SyncSitePageReferencesPayload) {
  const existing = await sitePageRepo.findByIds(payload.ids)
  if (existing.length === 0) throw new NotFoundError('Site page not found')
  for (const page of existing) {
    await assertProjectOwner(page.projectId, userId)
  }
  await enqueueSitePageReferenceSyncs(existing.map(p => p.id))
  return successResponse({ queued: existing.length }, 'Queued', 202)
}

export async function getSnapshots(userId: string, payload: GetSitePageSnapshotsPayload) {
  await assertPageOwner(payload.sitePageId, userId)
  const { rows, total } = await sitePageRepo.listSnapshots({
    sitePageId: payload.sitePageId,
    page: payload.page,
    limit: payload.limit,
  })
  return successResponse({
    items: rows.map(mapSitePageSnapshotToDTO),
    meta: paginatedMeta(payload.page, payload.limit, total),
  })
}

export async function createKeyword(userId: string, payload: CreateSitePageKeywordPayload) {
  const page = await assertPageOwner(payload.sitePageId, userId)

  let catalogId = payload.keywordId
  if (catalogId) {
    const catalog = await keywordRepo.findById(catalogId)
    if (!catalog) throw new NotFoundError('Keyword not found')
    if (catalog.projectId !== page.projectId) {
      throw new AppError('Keyword belongs to another project', 400)
    }
  }
  else {
    const catalog = await keywordRepo.upsertByPhrase({
      projectId: page.projectId,
      phrase: payload.keyword!.trim(),
      locale: payload.locale ?? null,
    })
    catalogId = catalog.id
  }

  const existingAttach = await keywordRepo.findAttach(payload.sitePageId, catalogId)
  if (existingAttach) {
    const joined = await sitePageRepo.findKeywordById(existingAttach.id)
    return successResponse(mapSitePageKeywordToDTO(joined!), 'Attached')
  }

  const row = await sitePageRepo.createKeyword({
    sitePageId: payload.sitePageId,
    keywordId: catalogId,
    sortOrder: payload.sortOrder ?? 0,
  })
  return successResponse(mapSitePageKeywordToDTO(row), 'Created', 201)
}

export async function editKeyword(userId: string, payload: EditSitePageKeywordPayload) {
  const existing = await sitePageRepo.findKeywordById(payload.id)
  if (!existing) throw new NotFoundError('Keyword not found')
  await assertPageOwner(existing.sitePageId, userId)
  const row = await sitePageRepo.updateKeyword(payload.id, {
    sortOrder: payload.sortOrder === undefined ? existing.sortOrder : payload.sortOrder,
    updatedAt: new Date(),
  })
  if (!row) throw new NotFoundError('Keyword not found')
  return successResponse(mapSitePageKeywordToDTO(row), 'Updated')
}

export async function removeKeywords(userId: string, payload: RemoveSitePageKeywordPayload) {
  const existing = await sitePageRepo.findKeywordsByIds(payload.ids)
  if (existing.length === 0) throw new NotFoundError('Keyword not found')
  const pageIds = [...new Set(existing.map(k => k.sitePageId))]
  for (const pageId of pageIds) {
    await assertPageOwner(pageId, userId)
  }
  const rows = await sitePageRepo.removeKeywords(payload.ids)
  return successResponse(rows.map(mapSitePageKeywordToDTO), 'Removed')
}

function mapGscMetrics(row: {
  clicks: number
  impressions: number
  ctr: number
  position: number
} | undefined): GscOverviewSummary | null {
  if (!row) return null
  return {
    clicks: row.clicks,
    impressions: row.impressions,
    ctr: row.ctr,
    position: row.position,
  }
}

function mapGaMetrics(row: {
  sessions: number
  totalUsers: number
  engagedSessions: number
  engagementRate: number
} | undefined): GaOverviewSummary | null {
  if (!row) return null
  return {
    sessions: row.sessions,
    totalUsers: row.totalUsers,
    engagedSessions: row.engagedSessions,
    engagementRate: row.engagementRate,
  }
}

function resolveComparePeriod(
  period: GscPeriod,
  comparePeriod: GscPeriod | undefined,
): {
  comparePeriod: GscPeriod | null
  compareRange: { startDate: string; endDate: string } | null
} {
  if (comparePeriod && comparePeriod !== period) {
    return {
      comparePeriod,
      compareRange: rangeForGscPeriod(comparePeriod),
    }
  }
  if (isGscMonthPeriod(period)) {
    const prev = shiftGscMonth(period, -1)
    return {
      comparePeriod: prev,
      compareRange: rangeForGscPeriod(prev),
    }
  }
  return { comparePeriod: null, compareRange: null }
}

/** Stage 17 — assemble GSC / GA / Links for one SitePage by normalized URL. */
export async function getCockpit(userId: string, payload: GetSitePageCockpitPayload) {
  const page = await assertPageOwner(payload.sitePageId, userId)
  const project = await assertProjectOwner(page.projectId, userId)
  const period = payload.period
  const range = rangeForGscPeriod(period)
  const { comparePeriod, compareRange } = resolveComparePeriod(period, payload.comparePeriod)

  const urlVariants = cockpitUrlVariants(page.url)
  const pathVariants = cockpitPathVariants(page.path)

  const hasGsc = Boolean(project.gscPropertyUri)
  const hasGa = Boolean(project.gaPropertyId)

  const [gscRow, gscCompareRow, gaRow, gaCompareRow, backlinks] = await Promise.all([
    hasGsc
      ? gscRepo.findPageForPeriod({
          projectId: page.projectId,
          period,
          pageUrls: urlVariants,
        })
      : Promise.resolve(undefined),
    hasGsc && comparePeriod
      ? gscRepo.findPageForPeriod({
          projectId: page.projectId,
          period: comparePeriod,
          pageUrls: urlVariants,
        })
      : Promise.resolve(undefined),
    hasGa
      ? analyticsRepo.findPageForPeriod({
          projectId: page.projectId,
          period,
          pagePaths: pathVariants,
        })
      : Promise.resolve(undefined),
    hasGa && comparePeriod
      ? analyticsRepo.findPageForPeriod({
          projectId: page.projectId,
          period: comparePeriod,
          pagePaths: pathVariants,
        })
      : Promise.resolve(undefined),
    linkRepo.listByTargetUrlVariants({
      projectId: page.projectId,
      urlVariants,
      limit: 100,
    }),
  ])

  return successResponse({
    sitePageId: page.id,
    projectId: page.projectId,
    url: page.url,
    path: page.path,
    period,
    search: {
      hasProperty: hasGsc,
      matchedPageUrl: gscRow?.pageUrl ?? null,
      period,
      periodStart: range.startDate,
      periodEnd: range.endDate,
      syncedAt: toIso(gscRow?.syncedAt ?? null),
      metrics: mapGscMetrics(gscRow),
      comparePeriod,
      comparePeriodStart: compareRange?.startDate ?? null,
      comparePeriodEnd: compareRange?.endDate ?? null,
      compareMetrics: mapGscMetrics(gscCompareRow),
    },
    traffic: {
      hasProperty: hasGa,
      matchedPagePath: gaRow?.pagePath ?? null,
      period,
      periodStart: range.startDate,
      periodEnd: range.endDate,
      syncedAt: toIso(gaRow?.syncedAt ?? null),
      metrics: mapGaMetrics(gaRow),
      comparePeriod,
      comparePeriodStart: compareRange?.startDate ?? null,
      comparePeriodEnd: compareRange?.endDate ?? null,
      compareMetrics: mapGaMetrics(gaCompareRow),
    },
    backlinks: {
      items: backlinks.rows.map(mapLinkToDTO),
      total: backlinks.total,
    },
  })
}
