import {
  paginatedMeta,
  parseLinkImportMatrix,
  parseLinkImportText,
  parseSpreadsheetId,
  successResponse,
  type CheckLinksPayload,
  type CreateLinkPayload,
  type EditLinkPayload,
  type ExportLinksPayload,
  type GetLinkChecksPayload,
  type GetLinksPayload,
  type GetLinksSummaryPayload,
  type GetSerpInspectionsPayload,
  type ImportLinksPayload,
  type ImportLinksSheetPayload,
  type RemoveLinkPayload,
  type SerpIndexLinksPayload,
} from '@seo/shared'
import { mapLinkCheckToDTO, mapLinkToDTO, mapSerpInspectionToDTO } from '../mappers/link.mapper.js'
import { enqueueLinkChecks } from '../queue/link-check.queue.js'
import { enqueueLinkSerpIndexChecks } from '../queue/link-serp-index.queue.js'
import * as categoryRepo from '../repositories/link-category.repository.js'
import * as linkRepo from '../repositories/link.repository.js'
import * as projectRepo from '../repositories/project.repository.js'
import { computeNextCheckAt } from '../utils/dates.js'
import { AppError, NotFoundError } from '../utils/errors.js'
import { toListAccess } from '../utils/repo-access.js'
import { assertProjectAccess, resolveAccessScope } from './project-access.service.js'
import { getSheetsAdapter } from '../integrations/google/index.js'
import { buildLinksWorkbook, workbookToRows } from '../utils/link-workbook.js'
import { recordAudit } from './audit-log.service.js'

async function assertProjectOwner(projectId: string, userId: string) {
  return assertProjectAccess(projectId, userId)
}

async function assertLinkOwner(linkId: string, userId: string) {
  const link = await linkRepo.findById(linkId)
  if (!link) throw new NotFoundError('Link not found')
  await assertProjectOwner(link.projectId, userId)
  return link
}

function periodToSince(period: '7d' | '30d'): Date {
  const days = period === '30d' ? 30 : 7
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000)
}

export async function getLinks(userId: string, payload: GetLinksPayload) {
  if (payload.projectId) await assertProjectOwner(payload.projectId, userId)
  const access = payload.projectId
    ? { all: true as const }
    : toListAccess(await resolveAccessScope(userId))
  const { rows, total } = await linkRepo.listLinks({
    ...access,
    projectId: payload.projectId,
    page: payload.page,
    limit: payload.limit,
    categoryId: payload.categoryId,
    status: payload.status,
    search: payload.search,
    sort: payload.sort,
  })
  return successResponse({
    items: rows.map(mapLinkToDTO),
    meta: paginatedMeta(payload.page, payload.limit, total),
  })
}

export async function getLinksSummary(userId: string, payload: GetLinksSummaryPayload) {
  if (payload.projectId) await assertProjectOwner(payload.projectId, userId)
  const access = payload.projectId
    ? { all: true as const }
    : toListAccess(await resolveAccessScope(userId))
  const scope = {
    ...access,
    projectId: payload.projectId,
    since: periodToSince(payload.period),
  }
  const [counts, health] = await Promise.all([
    linkRepo.summarizeByStatus(scope),
    linkRepo.summarizeHealth(scope),
  ])
  const unknown = counts.unknown ?? 0
  const missing = counts.missing ?? 0
  const error = counts.error ?? 0
  const anchorMismatch = counts.anchor_mismatch ?? 0
  const ok = counts.ok ?? 0
  const checking = counts.checking ?? 0
  return successResponse({
    period: payload.period,
    unknown,
    missing,
    error,
    anchorMismatch,
    ok,
    checking,
    total: unknown + missing + error + anchorMismatch + ok + checking,
    dofollow: health.dofollow,
    nofollow: health.nofollow,
    dofollowUnknown: health.dofollowUnknown,
    serpFound: health.serpFound,
    serpNotFound: health.serpNotFound,
    serpOther: health.serpOther,
    byCategory: health.byCategory,
  })
}

export async function createLink(userId: string, payload: CreateLinkPayload) {
  await assertProjectOwner(payload.projectId, userId)

  if (payload.categoryId) {
    const cat = await categoryRepo.findById(payload.categoryId)
    if (!cat || cat.projectId !== payload.projectId) {
      throw new AppError('Invalid category for project', 400)
    }
  }

  const nextCheckAt = computeNextCheckAt(payload.checkInterval)
  const row = await linkRepo.create({
    projectId: payload.projectId,
    categoryId: payload.categoryId ?? null,
    sourceUrl: payload.sourceUrl,
    targetUrl: payload.targetUrl,
    expectedAnchor: payload.expectedAnchor ?? null,
    checkInterval: payload.checkInterval,
    isActive: payload.isActive,
    nextCheckAt,
  })

  await recordAudit({
    resourceType: 'link',
    resourceId: row.id,
    action: 'create',
    before: null,
    after: row,
    createdBy: userId,
  })

  return successResponse(mapLinkToDTO(row), 'Created', 201)
}

export async function editLink(userId: string, payload: EditLinkPayload) {
  const existing = await assertLinkOwner(payload.id, userId)

  if (payload.categoryId) {
    const cat = await categoryRepo.findById(payload.categoryId)
    if (!cat || cat.projectId !== existing.projectId) {
      throw new AppError('Invalid category for project', 400)
    }
  }

  const interval = payload.checkInterval ?? existing.checkInterval
  const nextCheckAt =
    payload.checkInterval !== undefined || payload.isActive !== undefined
      ? computeNextCheckAt(interval)
      : existing.nextCheckAt

  const row = await linkRepo.update(payload.id, {
    categoryId: payload.categoryId === undefined ? existing.categoryId : payload.categoryId,
    sourceUrl: payload.sourceUrl ?? existing.sourceUrl,
    targetUrl: payload.targetUrl ?? existing.targetUrl,
    expectedAnchor:
      payload.expectedAnchor === undefined ? existing.expectedAnchor : payload.expectedAnchor,
    checkInterval: interval,
    isActive: payload.isActive ?? existing.isActive,
    nextCheckAt,
    updatedAt: new Date(),
  })

  if (!row) throw new NotFoundError('Link not found')

  await recordAudit({
    resourceType: 'link',
    resourceId: row.id,
    action: 'edit',
    before: existing,
    after: row,
    createdBy: userId,
  })

  return successResponse(mapLinkToDTO(row), 'Updated')
}

export async function removeLink(userId: string, payload: RemoveLinkPayload) {
  const existing = await linkRepo.findByIds(payload.ids)
  if (existing.length === 0) throw new NotFoundError('Link not found')
  for (const link of existing) {
    await assertProjectOwner(link.projectId, userId)
  }
  const rows = await linkRepo.removeMany(payload.ids)

  for (const row of rows) {
    await recordAudit({
      resourceType: 'link',
      resourceId: row.id,
      action: 'remove',
      before: row,
      after: null,
      createdBy: userId,
    })
  }

  return successResponse(rows.map(mapLinkToDTO), 'Removed')
}

export async function checkLinks(userId: string, payload: CheckLinksPayload) {
  for (const id of payload.ids) {
    await assertLinkOwner(id, userId)
  }
  const result = await enqueueLinkChecks(payload.ids)
  if (result.enqueued.length > 0) {
    await linkRepo.markChecking(result.enqueued)
  }
  return successResponse(result, 'Checks enqueued')
}

export async function serpIndexLinks(userId: string, payload: SerpIndexLinksPayload) {
  const rows = await linkRepo.findByIds(payload.ids)
  if (rows.length === 0) throw new NotFoundError('Link not found')

  for (const link of rows) {
    await assertProjectOwner(link.projectId, userId)
  }

  const result = await enqueueLinkSerpIndexChecks(payload.ids)
  if (result.enqueued.length > 0) {
    await linkRepo.markSerpChecking(result.enqueued)
  }
  return successResponse(result, 'Donor index checks enqueued')
}

export async function getLinkChecks(userId: string, payload: GetLinkChecksPayload) {
  await assertLinkOwner(payload.linkId, userId)
  const { rows, total } = await linkRepo.listChecks(payload)
  return successResponse({
    items: rows.map(mapLinkCheckToDTO),
    meta: paginatedMeta(payload.page, payload.limit, total),
  })
}

export async function getSerpInspections(userId: string, payload: GetSerpInspectionsPayload) {
  await assertLinkOwner(payload.linkId, userId)
  const { rows, total } = await linkRepo.listSerpInspections(payload)
  return successResponse({
    items: rows.map(mapSerpInspectionToDTO),
    meta: paginatedMeta(payload.page, payload.limit, total),
  })
}

async function loadWorkbookLookups(userId: string) {
  const scope = await resolveAccessScope(userId)
  const access = toListAccess(scope)
  const projectRows = scope.mode === 'all'
    ? (await projectRepo.listProjects({ all: true, page: 1, limit: 5000 })).rows
    : await projectRepo.findProjectsByIds(scope.projectIds)
  const categories = await categoryRepo.listAllForAccess(access)
  return {
    projects: projectRows.map(p => ({ id: p.id, name: p.name })),
    categories: categories.map(c => ({
      id: c.id,
      name: c.name,
      projectId: c.projectId,
    })),
  }
}

export async function exportLinksWorkbook(userId: string, payload: ExportLinksPayload) {
  if (payload.projectId) await assertProjectOwner(payload.projectId, userId)
  const lookups = await loadWorkbookLookups(userId)
  const ids = payload.ids
    ?.split(',')
    .map(s => s.trim())
    .filter(Boolean)
  const access = payload.projectId
    ? { all: true as const }
    : toListAccess(await resolveAccessScope(userId))
  const { rows } = await linkRepo.listLinks({
    ...access,
    projectId: payload.projectId,
    page: 1,
    limit: payload.limit ?? 5000,
    categoryId: payload.categoryId,
    status: payload.status,
    search: payload.search,
    sort: payload.sort,
    ids: ids?.length ? ids : undefined,
  })
  return buildLinksWorkbook({
    projects: lookups.projects,
    categories: lookups.categories,
    links: rows.map(r => ({
      id: r.id,
      projectId: r.projectId,
      projectName: r.projectName ?? 'NO_NAME',
      categoryId: r.categoryId,
      categoryName: r.categoryName,
      sourceUrl: r.sourceUrl,
      targetUrl: r.targetUrl,
      expectedAnchor: r.expectedAnchor,
      checkInterval: r.checkInterval,
    })),
  })
}

export async function downloadLinksTemplate(userId: string) {
  const lookups = await loadWorkbookLookups(userId)
  return buildLinksWorkbook({
    projects: lookups.projects,
    categories: lookups.categories,
    links: [],
  })
}

async function resolveCategoryId(params: {
  userId: string
  projectId: string
  categoryId?: string | null
  categoryName?: string | null
  byName: Map<string, string>
  byId: Map<string, { id: string; projectId: string; name: string }>
}): Promise<string | null> {
  const { projectId, categoryId, categoryName, byName, byId } = params
  if (categoryId) {
    const cat = byId.get(categoryId)
    if (!cat || cat.projectId !== projectId) {
      throw new AppError('Invalid category for project', 400)
    }
    return cat.id
  }
  if (!categoryName) return null
  const existing = byName.get(`${projectId}:${categoryName.toLowerCase()}`)
  if (existing) return existing
  const cat = await categoryRepo.create({ projectId, name: categoryName })
  byName.set(`${projectId}:${cat.name.toLowerCase()}`, cat.id)
  byId.set(cat.id, { id: cat.id, projectId: cat.projectId, name: cat.name })
  return cat.id
}

async function importParsedRows(
  userId: string,
  fallbackProjectId: string | undefined,
  parsed: ReturnType<typeof parseLinkImportText>,
) {
  const allCategories = await categoryRepo.listAllForAccess(
    toListAccess(await resolveAccessScope(userId)),
  )
  const byName = new Map(allCategories.map(c => [`${c.projectId}:${c.name.toLowerCase()}`, c.id]))
  const byId = new Map(allCategories.map(c => [c.id, { id: c.id, projectId: c.projectId, name: c.name }]))

  let created = 0
  let updated = 0
  let skipped = 0
  const errors: Array<{ row: number; message: string }> = []

  for (const item of parsed) {
    if (!item.ok) {
      errors.push({ row: item.row, message: item.message })
      skipped++
      continue
    }
    try {
      const projectId = item.data.projectId ?? fallbackProjectId
      if (!projectId) {
        throw new AppError('Select a project or fill the project column', 400)
      }
      await assertProjectOwner(projectId, userId)

      const categoryId = await resolveCategoryId({
        userId,
        projectId,
        categoryId: item.data.categoryId,
        categoryName: item.data.categoryName,
        byName,
        byId,
      })
      const checkInterval = item.data.checkInterval ?? 'daily'

      if (item.data.id) {
        const existing = await assertLinkOwner(item.data.id, userId)
        const interval = item.data.checkInterval ?? existing.checkInterval
        const row = await linkRepo.update(item.data.id, {
          categoryId: categoryId === undefined ? existing.categoryId : categoryId,
          sourceUrl: item.data.sourceUrl,
          targetUrl: item.data.targetUrl,
          expectedAnchor: item.data.expectedAnchor ?? null,
          checkInterval: interval,
          nextCheckAt: computeNextCheckAt(interval),
          updatedAt: new Date(),
        })
        if (!row) throw new NotFoundError('Link not found')
        await recordAudit({
          resourceType: 'link',
          resourceId: row.id,
          action: 'edit',
          before: existing,
          after: row,
          createdBy: userId,
        })
        updated++
        continue
      }

      const row = await linkRepo.create({
        projectId,
        categoryId,
        sourceUrl: item.data.sourceUrl,
        targetUrl: item.data.targetUrl,
        expectedAnchor: item.data.expectedAnchor ?? null,
        checkInterval,
        isActive: true,
        nextCheckAt: computeNextCheckAt(checkInterval),
      })
      await recordAudit({
        resourceType: 'link',
        resourceId: row.id,
        action: 'create',
        before: null,
        after: row,
        createdBy: userId,
      })
      created++
    }
    catch (err) {
      skipped++
      errors.push({
        row: item.row,
        message: err instanceof Error ? err.message : 'Import failed',
      })
    }
  }

  return successResponse({ created, updated, skipped, errors })
}

export async function importLinksCsv(userId: string, payload: ImportLinksPayload) {
  if (!payload.csv) throw new AppError('CSV is empty', 400)
  const parsed = parseLinkImportText(payload.csv)
  if (parsed.length === 0) throw new AppError('CSV is empty', 400)
  return importParsedRows(userId, payload.projectId, parsed)
}

export async function importLinksFile(
  userId: string,
  file: { buffer: Buffer; originalname: string },
  projectId?: string,
) {
  const name = file.originalname.toLowerCase()
  let parsed: ReturnType<typeof parseLinkImportText>
  if (name.endsWith('.xlsx') || name.endsWith('.xls')) {
    const matrix = await workbookToRows(file.buffer)
    parsed = parseLinkImportMatrix(matrix)
  }
  else {
    parsed = parseLinkImportText(file.buffer.toString('utf8'))
  }
  if (parsed.length === 0) throw new AppError('Import file is empty', 400)
  return importParsedRows(userId, projectId, parsed)
}

export async function importLinksSheet(userId: string, payload: ImportLinksSheetPayload) {
  const spreadsheetId = parseSpreadsheetId(payload.spreadsheetUrl)
  if (!spreadsheetId) throw new AppError('Invalid Google Sheets URL or id', 400)
  const sheets = await getSheetsAdapter(userId)
  const values = await sheets.readRange(spreadsheetId, payload.range)
  if (values.length === 0) throw new AppError('Sheet range is empty', 400)
  const parsed = parseLinkImportMatrix(values.map(row => row.map(cell => String(cell ?? ''))))
  if (parsed.length === 0) throw new AppError('Sheet has no data rows', 400)
  return importParsedRows(userId, payload.projectId, parsed)
}
