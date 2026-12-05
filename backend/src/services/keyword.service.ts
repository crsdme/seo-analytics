import {
  paginatedMeta,
  parseKeywordImportMatrix,
  parseKeywordImportText,
  parseSpreadsheetId,
  successResponse,
  type AttachKeywordPagesPayload,
  type CreateKeywordPayload,
  type DetachKeywordPagesPayload,
  type EditKeywordPayload,
  type ExportKeywordsPayload,
  type GetKeywordsPayload,
  type ImportKeywordsPayload,
  type ImportKeywordsSheetPayload,
  type KeywordSegmentRef,
  type RemoveKeywordPayload,
} from '@seo/shared'
import { getSheetsAdapter } from '../integrations/google/index.js'
import { mapKeywordToDTO } from '../mappers/keyword.mapper.js'
import * as keywordRepo from '../repositories/keyword.repository.js'
import * as keywordSegmentRepo from '../repositories/keyword-segment.repository.js'
import * as languageRepo from '../repositories/language.repository.js'
import * as projectRepo from '../repositories/project.repository.js'
import * as sitePageRepo from '../repositories/site-page.repository.js'
import { AppError, NotFoundError } from '../utils/errors.js'
import { toListAccess } from '../utils/repo-access.js'
import { assertProjectAccess, resolveAccessScope } from './project-access.service.js'
import { buildKeywordsWorkbook } from '../utils/keyword-workbook.js'
import { workbookToRows } from '../utils/link-workbook.js'
import { recordAudit } from './audit-log.service.js'

async function assertProjectOwner(projectId: string, userId: string) {
  return assertProjectAccess(projectId, userId)
}

async function assertKeywordOwner(keywordId: string, userId: string) {
  const row = await keywordRepo.findById(keywordId)
  if (!row) throw new NotFoundError('Keyword not found')
  await assertProjectOwner(row.projectId, userId)
  return row
}

async function assertSegmentsInProject(
  segmentIds: string[] | undefined,
  projectId: string,
): Promise<KeywordSegmentRef[]> {
  if (!segmentIds || segmentIds.length === 0) return []
  const unique = [...new Set(segmentIds)]
  const segments: KeywordSegmentRef[] = []
  for (const segmentId of unique) {
    const segment = await keywordSegmentRepo.findById(segmentId)
    if (!segment || segment.projectId !== projectId) {
      throw new AppError('Segment not found in project', 400)
    }
    segments.push({ id: segment.id, name: segment.name, color: segment.color })
  }
  return segments
}

export async function getKeywords(userId: string, payload: GetKeywordsPayload) {
  if (payload.projectId) await assertProjectOwner(payload.projectId, userId)
  const access = payload.projectId
    ? { all: true as const }
    : toListAccess(await resolveAccessScope(userId))
  const { rows, total } = await keywordRepo.listKeywords({
    ...access,
    projectId: payload.projectId,
    page: payload.page,
    limit: payload.limit,
    search: payload.search,
    segmentId: payload.segmentId,
    withoutSegment: payload.withoutSegment,
    locale: payload.locale,
    unattached: payload.unattached,
    sort: payload.sort,
  })
  return successResponse({
    items: rows.map(mapKeywordToDTO),
    meta: paginatedMeta(payload.page, payload.limit, total),
  })
}

export async function createKeyword(userId: string, payload: CreateKeywordPayload) {
  await assertProjectOwner(payload.projectId, userId)
  const segments = await assertSegmentsInProject(payload.segmentIds, payload.projectId)

  const existing = await keywordRepo.findByProjectAndPhrase(payload.projectId, payload.phrase)
  if (existing) {
    throw new AppError('Keyword already exists in this project', 400)
  }

  const row = await keywordRepo.create({
    projectId: payload.projectId,
    phrase: payload.phrase.trim(),
    locale: payload.locale ?? null,
    frequency: payload.frequency ?? null,
    priority: payload.priority ?? 0,
  })

  const savedSegments = await keywordRepo.setSegments(
    row.id,
    segments.map(s => s.id),
  )

  if (payload.sitePageIds.length > 0) {
    const pages = await sitePageRepo.findByIds(payload.sitePageIds)
    for (const page of pages) {
      if (page.projectId !== payload.projectId) {
        throw new AppError('Site page belongs to another project', 400)
      }
      if (page.projectId) await assertProjectOwner(page.projectId, userId)
    }
    await keywordRepo.attachMany({ keywordId: row.id, sitePageIds: payload.sitePageIds })
  }

  await recordAudit({
    resourceType: 'keyword',
    resourceId: row.id,
    action: 'create',
    before: null,
    after: row,
    createdBy: userId,
  })

  return successResponse(
    mapKeywordToDTO({
      ...row,
      pageCount: payload.sitePageIds.length,
      segments: savedSegments,
    }),
    'Created',
    201,
  )
}

export async function editKeyword(userId: string, payload: EditKeywordPayload) {
  const existing = await assertKeywordOwner(payload.id, userId)

  if (payload.phrase !== undefined) {
    const clash = await keywordRepo.findByProjectAndPhrase(existing.projectId, payload.phrase)
    if (clash && clash.id !== existing.id) {
      throw new AppError('Keyword already exists in this project', 400)
    }
  }

  if (payload.segmentIds !== undefined) {
    await assertSegmentsInProject(payload.segmentIds, existing.projectId)
  }

  const row = await keywordRepo.update(payload.id, {
    phrase: payload.phrase === undefined ? existing.phrase : payload.phrase.trim(),
    locale: payload.locale === undefined ? existing.locale : payload.locale,
    frequency: payload.frequency === undefined ? existing.frequency : payload.frequency,
    priority: payload.priority === undefined ? existing.priority : payload.priority,
    updatedAt: new Date(),
  })
  if (!row) throw new NotFoundError('Keyword not found')

  const segments = payload.segmentIds !== undefined
    ? await keywordRepo.setSegments(row.id, payload.segmentIds)
    : await keywordRepo.getSegments(row.id)

  await recordAudit({
    resourceType: 'keyword',
    resourceId: row.id,
    action: 'edit',
    before: existing,
    after: row,
    createdBy: userId,
  })

  return successResponse(
    mapKeywordToDTO({
      ...row,
      segments,
    }),
    'Updated',
  )
}

export async function removeKeywords(userId: string, payload: RemoveKeywordPayload) {
  const existing = await keywordRepo.findByIds(payload.ids)
  if (existing.length === 0) throw new NotFoundError('Keyword not found')
  for (const row of existing) {
    await assertProjectOwner(row.projectId, userId)
  }
  const rows = await keywordRepo.removeMany(payload.ids)

  for (const row of rows) {
    await recordAudit({
      resourceType: 'keyword',
      resourceId: row.id,
      action: 'remove',
      before: row,
      after: null,
      createdBy: userId,
    })
  }

  return successResponse(rows.map(r => mapKeywordToDTO({ ...r, segments: [] })), 'Removed')
}

export async function attachPages(userId: string, payload: AttachKeywordPagesPayload) {
  const keyword = await assertKeywordOwner(payload.keywordId, userId)
  const pages = await sitePageRepo.findByIds(payload.sitePageIds)
  if (pages.length === 0) throw new NotFoundError('Site page not found')
  for (const page of pages) {
    if (page.projectId !== keyword.projectId) {
      throw new AppError('Site page belongs to another project', 400)
    }
    await assertProjectOwner(page.projectId, userId)
  }
  const attached = await keywordRepo.attachMany({
    keywordId: payload.keywordId,
    sitePageIds: payload.sitePageIds,
  })
  return successResponse({ attached }, 'Attached')
}

export async function detachPages(userId: string, payload: DetachKeywordPagesPayload) {
  await assertKeywordOwner(payload.keywordId, userId)
  const detached = await keywordRepo.detachMany({
    keywordId: payload.keywordId,
    sitePageIds: payload.sitePageIds,
  })
  return successResponse({ detached }, 'Detached')
}

async function loadWorkbookProjects(userId: string) {
  const scope = await resolveAccessScope(userId)
  const projectRows = scope.mode === 'all'
    ? (await projectRepo.listProjects({ all: true, page: 1, limit: 5000 })).rows
    : await projectRepo.findProjectsByIds(scope.projectIds)
  return projectRows.map(p => ({ id: p.id, name: p.name }))
}

async function loadAccessibleSegments(userId: string) {
  return keywordSegmentRepo.listAllForAccess(toListAccess(await resolveAccessScope(userId)))
}

async function resolveImportSegmentIds(params: {
  projectId: string
  segmentIds?: string[]
  segmentNames?: string[]
  segmentId?: string | null
  segmentName?: string | null
  byName: Map<string, string>
}): Promise<string[] | undefined> {
  const { projectId, byName } = params

  const hasMulti = params.segmentIds !== undefined || params.segmentNames !== undefined
  const hasLegacy = params.segmentId !== undefined || params.segmentName !== undefined
  if (!hasMulti && !hasLegacy) return undefined

  const ids = new Set<string>()
  const names: string[] = []

  for (const id of params.segmentIds ?? []) ids.add(id)
  if (params.segmentId) ids.add(params.segmentId)

  for (const name of params.segmentNames ?? []) {
    if (name.trim()) names.push(name.trim())
  }
  if (params.segmentName?.trim()) names.push(params.segmentName.trim())

  for (const id of ids) {
    await assertSegmentsInProject([id], projectId)
  }

  for (const name of names) {
    const key = `${projectId}:${name.toLowerCase()}`
    const existing = byName.get(key)
    if (existing) {
      ids.add(existing)
      continue
    }
    const created = await keywordSegmentRepo.upsertByName({
      projectId,
      name,
    })
    byName.set(key, created.id)
    ids.add(created.id)
  }

  return [...ids]
}

async function loadWorkbookLocales() {
  const rows = await languageRepo.listActiveLanguages()
  return rows.map(l => ({ code: l.code, name: l.name }))
}

export async function exportKeywordsWorkbook(userId: string, payload: ExportKeywordsPayload) {
  if (payload.projectId) await assertProjectOwner(payload.projectId, userId)
  const [projects, segments, locales] = await Promise.all([
    loadWorkbookProjects(userId),
    loadAccessibleSegments(userId),
    loadWorkbookLocales(),
  ])
  const ids = payload.ids
    ?.split(',')
    .map(s => s.trim())
    .filter(Boolean)
  const access = payload.projectId
    ? { all: true as const }
    : toListAccess(await resolveAccessScope(userId))
  const { rows } = await keywordRepo.listKeywords({
    ...access,
    projectId: payload.projectId,
    page: 1,
    limit: payload.limit ?? 20000,
    search: payload.search,
    segmentId: payload.segmentId,
    withoutSegment: payload.withoutSegment,
    locale: payload.locale,
    unattached: payload.unattached,
    sort: payload.sort,
    ids: ids?.length ? ids : undefined,
  })
  return buildKeywordsWorkbook({
    projects,
    segments: segments.map(s => ({ id: s.id, name: s.name, projectId: s.projectId })),
    locales,
    keywords: rows.map(r => ({
      id: r.id,
      projectId: r.projectId,
      projectName: r.projectName ?? 'NO_NAME',
      phrase: r.phrase,
      locale: r.locale,
      frequency: r.frequency,
      segments: r.segments,
      priority: r.priority,
    })),
  })
}

export async function downloadKeywordsTemplate(userId: string) {
  const [projects, segments, locales] = await Promise.all([
    loadWorkbookProjects(userId),
    loadAccessibleSegments(userId),
    loadWorkbookLocales(),
  ])
  return buildKeywordsWorkbook({
    projects,
    segments: segments.map(s => ({ id: s.id, name: s.name, projectId: s.projectId })),
    locales,
    keywords: [],
  })
}

async function importParsedRows(
  userId: string,
  fallbackProjectId: string | undefined,
  parsed: ReturnType<typeof parseKeywordImportText>,
) {
  let created = 0
  let updated = 0
  let skipped = 0
  const errors: Array<{ row: number; message: string }> = []
  const allSegments = await loadAccessibleSegments(userId)
  const byName = new Map(allSegments.map(s => [`${s.projectId}:${s.name.toLowerCase()}`, s.id]))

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

      const phrase = item.data.phrase.trim()
      const locale = item.data.locale === undefined ? null : item.data.locale
      const frequency = item.data.frequency === undefined ? null : item.data.frequency
      const priority = item.data.priority ?? 0
      const segmentIds = await resolveImportSegmentIds({
        projectId,
        segmentIds: item.data.segmentIds,
        segmentNames: item.data.segmentNames,
        segmentId: item.data.segmentId,
        segmentName: item.data.segmentName,
        byName,
      })

      if (item.data.id) {
        const existing = await assertKeywordOwner(item.data.id, userId)
        if (existing.projectId !== projectId) {
          throw new AppError('Keyword belongs to another project', 400)
        }
        if (phrase.toLowerCase() !== existing.phrase.toLowerCase()) {
          const clash = await keywordRepo.findByProjectAndPhrase(projectId, phrase)
          if (clash && clash.id !== existing.id) {
            throw new AppError('Keyword already exists in this project', 400)
          }
        }
        const row = await keywordRepo.update(existing.id, {
          phrase,
          locale: item.data.locale === undefined ? existing.locale : locale,
          frequency: item.data.frequency === undefined ? existing.frequency : frequency,
          priority: item.data.priority === undefined ? existing.priority : priority,
          updatedAt: new Date(),
        })
        if (!row) throw new NotFoundError('Keyword not found')
        if (segmentIds !== undefined) {
          await keywordRepo.setSegments(row.id, segmentIds)
        }
        await recordAudit({
          resourceType: 'keyword',
          resourceId: row.id,
          action: 'edit',
          before: existing,
          after: row,
          createdBy: userId,
        })
        updated++
        continue
      }

      const existingByPhrase = await keywordRepo.findByProjectAndPhrase(projectId, phrase)
      if (existingByPhrase) {
        const row = await keywordRepo.update(existingByPhrase.id, {
          phrase,
          locale: item.data.locale === undefined ? existingByPhrase.locale : locale,
          frequency: item.data.frequency === undefined ? existingByPhrase.frequency : frequency,
          priority: item.data.priority === undefined ? existingByPhrase.priority : priority,
          updatedAt: new Date(),
        })
        if (!row) throw new NotFoundError('Keyword not found')
        if (segmentIds !== undefined) {
          await keywordRepo.setSegments(row.id, segmentIds)
        }
        await recordAudit({
          resourceType: 'keyword',
          resourceId: row.id,
          action: 'edit',
          before: existingByPhrase,
          after: row,
          createdBy: userId,
        })
        updated++
        continue
      }

      const row = await keywordRepo.create({
        projectId,
        phrase,
        locale,
        frequency,
        priority,
      })
      if (segmentIds !== undefined) {
        await keywordRepo.setSegments(row.id, segmentIds)
      }
      await recordAudit({
        resourceType: 'keyword',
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

export async function importKeywordsCsv(userId: string, payload: ImportKeywordsPayload) {
  if (!payload.csv) throw new AppError('CSV is empty', 400)
  const parsed = parseKeywordImportText(payload.csv)
  if (parsed.length === 0) throw new AppError('CSV is empty', 400)
  return importParsedRows(userId, payload.projectId, parsed)
}

export async function importKeywordsFile(
  userId: string,
  file: { buffer: Buffer; originalname: string },
  projectId?: string,
) {
  const name = file.originalname.toLowerCase()
  let parsed: ReturnType<typeof parseKeywordImportText>
  if (name.endsWith('.xlsx') || name.endsWith('.xls')) {
    const matrix = await workbookToRows(file.buffer)
    parsed = parseKeywordImportMatrix(matrix)
  }
  else {
    parsed = parseKeywordImportText(file.buffer.toString('utf8'))
  }
  if (parsed.length === 0) throw new AppError('Import file is empty', 400)
  return importParsedRows(userId, projectId, parsed)
}

export async function importKeywordsSheet(userId: string, payload: ImportKeywordsSheetPayload) {
  const spreadsheetId = parseSpreadsheetId(payload.spreadsheetUrl)
  if (!spreadsheetId) throw new AppError('Invalid Google Sheets URL or id', 400)
  const sheets = await getSheetsAdapter(userId)
  const values = await sheets.readRange(spreadsheetId, payload.range)
  if (values.length === 0) throw new AppError('Sheet range is empty', 400)
  const parsed = parseKeywordImportMatrix(values.map(row => row.map(cell => String(cell ?? ''))))
  if (parsed.length === 0) throw new AppError('Sheet has no data rows', 400)
  return importParsedRows(userId, payload.projectId, parsed)
}
