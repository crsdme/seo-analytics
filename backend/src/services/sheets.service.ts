import {
  KEYWORDS_DOMAIN_SHEET_HEADERS,
  KEYWORDS_DOMAIN_SHEET_MAPPING_VERSION,
  KEYWORDS_DOMAIN_SHEET_NAME,
  LINKS_DOMAIN_SHEET_HEADERS,
  LINKS_DOMAIN_SHEET_MAPPING_VERSION,
  LINKS_DOMAIN_SHEET_NAME,
  MASTER_INDEX_HEADERS,
  MASTER_SECTION_HEADERS,
  MASTER_SHEET_MAPPING_VERSION,
  MASTER_SHEET_NAME,
  MASTER_SHEET_TABS,
  TEXTS_DOMAIN_SHEET_HEADERS,
  TEXTS_DOMAIN_SHEET_MAPPING_VERSION,
  TEXTS_DOMAIN_SHEET_NAME,
  successResponse,
  type DriveAttachmentRole,
  type MasterSheetSection,
  type PublishDomainSheetPayload,
  type RefreshMasterSheetPayload,
  type SyncSheetsPayload,
} from '@seo/shared'
import { getSheetsAdapter } from '../integrations/google/index.js'
import { mapDriveAttachmentToDTO } from '../mappers/drive-attachment.mapper.js'
import {
  mapKeywordToKeywordsSheetRow,
  mapLinkToLinksSheetRow,
  mapSitePageToTextsSheetRow,
  sheetFormulaArgSeparator,
  sheetTabHyperlinkFormula,
} from '../mappers/sheet-publish.mapper.js'
import * as attachmentRepo from '../repositories/drive-attachment.repository.js'
import * as keywordRepo from '../repositories/keyword.repository.js'
import * as languageRepo from '../repositories/language.repository.js'
import * as linkRepo from '../repositories/link.repository.js'
import * as projectRepo from '../repositories/project.repository.js'
import * as reportRepo from '../repositories/report.repository.js'
import * as sitePageRepo from '../repositories/site-page.repository.js'
import { toIsoRequired } from '../utils/dates.js'
import { AppError, NotFoundError } from '../utils/errors.js'
import { recordAudit } from './audit-log.service.js'
import { ensureProjectDriveWorkspace } from './drive.service.js'

const SHEET_MIME = 'application/vnd.google-apps.spreadsheet'
const DOC_MIME = 'application/vnd.google-apps.document'
const LINKS_PUBLISH_LIMIT = 5000
const KEYWORDS_PUBLISH_LIMIT = 20000
const TEXTS_PUBLISH_LIMIT = 20000
const MASTER_DOC_ROWS_CAP = 50
const MASTER_REPORT_ROWS_CAP = 50

type SheetRef = {
  id: string
  name: string
  mimeType: string
  webViewLink: string | null
  modifiedTime: string | null
}

function isMissingFile(err: unknown) {
  return err instanceof AppError && /not found|404|File not found/i.test(err.message)
}

async function ensureDomainSheetAttached(input: {
  projectId: string
  driveFileId: string
  mimeType: string
  name: string
  url: string | null
  role: Extract<DriveAttachmentRole, 'links_sheet' | 'keywords_sheet' | 'texts_sheet'>
}): Promise<{ created: boolean; attachment: Awaited<ReturnType<typeof attachmentRepo.create>> | Awaited<ReturnType<typeof attachmentRepo.findDuplicate>> }> {
  const existing = await attachmentRepo.findDuplicate({
    projectId: input.projectId,
    driveFileId: input.driveFileId,
    role: input.role,
    entityType: 'project',
    entityId: input.projectId,
  })
  if (existing) {
    return { created: false, attachment: existing }
  }
  const attachment = await attachmentRepo.create({
    projectId: input.projectId,
    driveFileId: input.driveFileId,
    mimeType: input.mimeType,
    name: input.name,
    url: input.url,
    role: input.role,
    entityType: 'project',
    entityId: input.projectId,
  })
  return { created: true, attachment }
}

async function publishLinksDomain(userId: string, projectId: string) {
  const { project, drive, connectionId, tree } = await ensureProjectDriveWorkspace(
    userId,
    projectId,
  )

  const byName = new Map(
    [...tree.created, ...tree.existing].map(f => [f.name, f] as const),
  )
  const linksFolder = byName.get('links')
  if (!linksFolder) {
    throw new AppError('Failed to ensure links Drive folder', 500)
  }

  const sheets = await getSheetsAdapter(userId, connectionId)

  const existingAttach = (
    await attachmentRepo.listAttachments({
      projectId: project.id,
      entityType: 'project',
      entityId: project.id,
      role: 'links_sheet',
    })
  ).find(a => a.mimeType === SHEET_MIME)

  async function resolveExistingSheet(candidate: SheetRef | null): Promise<SheetRef | null> {
    if (!candidate) return null
    try {
      await sheets.readRange(candidate.id, 'A1')
      return candidate
    }
    catch (err) {
      if (!isMissingFile(err)) throw err
      return null
    }
  }

  let sheetMeta: SheetRef | null = existingAttach
    ? {
        id: existingAttach.driveFileId,
        name: existingAttach.name,
        mimeType: existingAttach.mimeType,
        webViewLink: existingAttach.url,
        modifiedTime: null,
      }
    : null

  sheetMeta = await resolveExistingSheet(sheetMeta)

  if (!sheetMeta && existingAttach) {
    await attachmentRepo.removeMany([existingAttach.id])
  }

  if (!sheetMeta) {
    const children = await drive.listChildren(linksFolder.id)
    const found = children.find(
      c =>
        c.mimeType === SHEET_MIME
        && c.name.toLowerCase() === LINKS_DOMAIN_SHEET_NAME.toLowerCase(),
    )
    sheetMeta = await resolveExistingSheet(found ?? null)
  }

  let created = false
  if (!sheetMeta) {
    const createdSheet = await sheets.createSpreadsheet(LINKS_DOMAIN_SHEET_NAME)
    sheetMeta = await drive.moveFileToFolder(createdSheet.id, linksFolder.id)
    created = true
  }

  const { rows } = await linkRepo.listLinks({
    all: true,
    projectId: project.id,
    page: 1,
    limit: LINKS_PUBLISH_LIMIT,
  })

  const matrix: string[][] = [
    [...LINKS_DOMAIN_SHEET_HEADERS],
    ...rows.map(row => mapLinkToLinksSheetRow({
      id: row.id,
      projectId: row.projectId,
      projectName: row.projectName ?? 'NO_NAME',
      categoryId: row.categoryId,
      categoryName: row.categoryName,
      sourceUrl: row.sourceUrl,
      targetUrl: row.targetUrl,
      expectedAnchor: row.expectedAnchor,
      checkInterval: row.checkInterval,
    })),
  ]

  // Idempotent overwrite: clear previous data range, then write header + rows.
  // USER_ENTERED so https:// URLs auto-link (RAW leaves them non-clickable until cell edit).
  await sheets.clearRange(sheetMeta.id)
  await sheets.writeRange(sheetMeta.id, 'A1', matrix, { valueInputOption: 'USER_ENTERED' })

  // Refresh Drive meta after write (name / webViewLink may be stale from orphan reuse)
  let finalMeta = sheetMeta
  try {
    const fresh = await drive.getFile(sheetMeta.id)
    finalMeta = {
      id: fresh.id,
      name: fresh.name,
      mimeType: fresh.mimeType,
      webViewLink: fresh.webViewLink,
      modifiedTime: fresh.modifiedTime,
    }
  }
  catch {
    // Keep sheetMeta if Drive get fails; Sheets write already succeeded.
  }

  const { created: attachmentCreated, attachment } = await ensureDomainSheetAttached({
    projectId: project.id,
    driveFileId: finalMeta.id,
    mimeType: finalMeta.mimeType,
    name: finalMeta.name,
    url: finalMeta.webViewLink,
    role: 'links_sheet',
  })

  await recordAudit({
    resourceType: 'project',
    resourceId: project.id,
    action: 'edit',
    before: null,
    after: {
      publishDomainSheet: {
        domain: 'links',
        spreadsheetId: finalMeta.id,
        rowsWritten: rows.length,
        created,
        mappingVersion: LINKS_DOMAIN_SHEET_MAPPING_VERSION,
      },
    },
    createdBy: userId,
  })

  return successResponse({
    projectId: project.id,
    domain: 'links' as const,
    spreadsheetId: finalMeta.id,
    spreadsheetUrl: finalMeta.webViewLink,
    spreadsheetName: finalMeta.name,
    created,
    rowsWritten: rows.length,
    mappingVersion: LINKS_DOMAIN_SHEET_MAPPING_VERSION,
    attachment: attachment ? mapDriveAttachmentToDTO(attachment) : null,
    attachmentCreated,
  })
}

async function publishKeywordsDomain(userId: string, projectId: string) {
  const { project, drive, connectionId, tree } = await ensureProjectDriveWorkspace(
    userId,
    projectId,
  )

  const byName = new Map(
    [...tree.created, ...tree.existing].map(f => [f.name, f] as const),
  )
  const semanticsFolder = byName.get('semantics')
  if (!semanticsFolder) {
    throw new AppError('Failed to ensure semantics Drive folder', 500)
  }

  const sheets = await getSheetsAdapter(userId, connectionId)

  const existingAttach = (
    await attachmentRepo.listAttachments({
      projectId: project.id,
      entityType: 'project',
      entityId: project.id,
      role: 'keywords_sheet',
    })
  ).find(a => a.mimeType === SHEET_MIME)

  async function resolveExistingSheet(candidate: SheetRef | null): Promise<SheetRef | null> {
    if (!candidate) return null
    try {
      await sheets.readRange(candidate.id, 'A1')
      return candidate
    }
    catch (err) {
      if (!isMissingFile(err)) throw err
      return null
    }
  }

  let sheetMeta: SheetRef | null = existingAttach
    ? {
        id: existingAttach.driveFileId,
        name: existingAttach.name,
        mimeType: existingAttach.mimeType,
        webViewLink: existingAttach.url,
        modifiedTime: null,
      }
    : null

  sheetMeta = await resolveExistingSheet(sheetMeta)

  if (!sheetMeta && existingAttach) {
    await attachmentRepo.removeMany([existingAttach.id])
  }

  if (!sheetMeta) {
    const children = await drive.listChildren(semanticsFolder.id)
    const found = children.find(
      c =>
        c.mimeType === SHEET_MIME
        && c.name.toLowerCase() === KEYWORDS_DOMAIN_SHEET_NAME.toLowerCase(),
    )
    sheetMeta = await resolveExistingSheet(found ?? null)
  }

  let created = false
  if (!sheetMeta) {
    const createdSheet = await sheets.createSpreadsheet(KEYWORDS_DOMAIN_SHEET_NAME)
    sheetMeta = await drive.moveFileToFolder(createdSheet.id, semanticsFolder.id)
    created = true
  }

  const [{ rows }, locales] = await Promise.all([
    keywordRepo.listKeywords({
      all: true,
      projectId: project.id,
      page: 1,
      limit: KEYWORDS_PUBLISH_LIMIT,
    }),
    languageRepo.listActiveLanguages(),
  ])
  const localesByCode = new Map(
    locales.map(l => [l.code.toLowerCase(), { code: l.code, name: l.name }]),
  )

  const matrix: string[][] = [
    [...KEYWORDS_DOMAIN_SHEET_HEADERS],
    ...rows.map(row => mapKeywordToKeywordsSheetRow({
      id: row.id,
      projectId: row.projectId,
      projectName: row.projectName ?? 'NO_NAME',
      phrase: row.phrase,
      locale: row.locale,
      frequency: row.frequency,
      segments: row.segments,
      priority: row.priority,
    }, localesByCode)),
  ]

  await sheets.clearRange(sheetMeta.id)
  await sheets.writeRange(sheetMeta.id, 'A1', matrix)

  let finalMeta = sheetMeta
  try {
    const fresh = await drive.getFile(sheetMeta.id)
    finalMeta = {
      id: fresh.id,
      name: fresh.name,
      mimeType: fresh.mimeType,
      webViewLink: fresh.webViewLink,
      modifiedTime: fresh.modifiedTime,
    }
  }
  catch {
    // Keep sheetMeta if Drive get fails
  }

  const { created: attachmentCreated, attachment } = await ensureDomainSheetAttached({
    projectId: project.id,
    driveFileId: finalMeta.id,
    mimeType: finalMeta.mimeType,
    name: finalMeta.name,
    url: finalMeta.webViewLink,
    role: 'keywords_sheet',
  })

  await recordAudit({
    resourceType: 'project',
    resourceId: project.id,
    action: 'edit',
    before: null,
    after: {
      publishDomainSheet: {
        domain: 'keywords',
        spreadsheetId: finalMeta.id,
        rowsWritten: rows.length,
        created,
        mappingVersion: KEYWORDS_DOMAIN_SHEET_MAPPING_VERSION,
      },
    },
    createdBy: userId,
  })

  return successResponse({
    projectId: project.id,
    domain: 'keywords' as const,
    spreadsheetId: finalMeta.id,
    spreadsheetUrl: finalMeta.webViewLink,
    spreadsheetName: finalMeta.name,
    created,
    rowsWritten: rows.length,
    mappingVersion: KEYWORDS_DOMAIN_SHEET_MAPPING_VERSION,
    attachment: attachment ? mapDriveAttachmentToDTO(attachment) : null,
    attachmentCreated,
  })
}

async function publishTextsDomain(userId: string, projectId: string) {
  const { project, drive, connectionId, tree } = await ensureProjectDriveWorkspace(
    userId,
    projectId,
  )

  const byName = new Map(
    [...tree.created, ...tree.existing].map(f => [f.name, f] as const),
  )
  const textFolder = byName.get('text')
  if (!textFolder) {
    throw new AppError('Failed to ensure text Drive folder', 500)
  }

  const sheets = await getSheetsAdapter(userId, connectionId)

  const existingAttach = (
    await attachmentRepo.listAttachments({
      projectId: project.id,
      entityType: 'project',
      entityId: project.id,
      role: 'texts_sheet',
    })
  ).find(a => a.mimeType === SHEET_MIME)

  async function resolveExistingSheet(candidate: SheetRef | null): Promise<SheetRef | null> {
    if (!candidate) return null
    try {
      await sheets.readRange(candidate.id, 'A1')
      return candidate
    }
    catch (err) {
      if (!isMissingFile(err)) throw err
      return null
    }
  }

  let sheetMeta: SheetRef | null = existingAttach
    ? {
        id: existingAttach.driveFileId,
        name: existingAttach.name,
        mimeType: existingAttach.mimeType,
        webViewLink: existingAttach.url,
        modifiedTime: null,
      }
    : null

  sheetMeta = await resolveExistingSheet(sheetMeta)

  if (!sheetMeta && existingAttach) {
    await attachmentRepo.removeMany([existingAttach.id])
  }

  if (!sheetMeta) {
    const children = await drive.listChildren(textFolder.id)
    const found = children.find(
      c =>
        c.mimeType === SHEET_MIME
        && c.name.toLowerCase() === TEXTS_DOMAIN_SHEET_NAME.toLowerCase(),
    )
    sheetMeta = await resolveExistingSheet(found ?? null)
  }

  let created = false
  if (!sheetMeta) {
    const createdSheet = await sheets.createSpreadsheet(TEXTS_DOMAIN_SHEET_NAME)
    sheetMeta = await drive.moveFileToFolder(createdSheet.id, textFolder.id)
    created = true
  }

  const [{ rows: pages }, pageAttachments] = await Promise.all([
    sitePageRepo.listPages({
      all: true,
      projectId: project.id,
      page: 1,
      limit: TEXTS_PUBLISH_LIMIT,
      archived: 'active',
    }),
    attachmentRepo.listAttachments({
      projectId: project.id,
      entityType: 'site-page',
    }),
  ])

  type PageDocs = { tzDocUrl: string | null; textDocUrl: string | null }
  const docsByPage = new Map<string, PageDocs>()
  for (const a of pageAttachments) {
    if (!a.entityId) continue
    if (a.role !== 'tz' && a.role !== 'text_source') continue
    const current = docsByPage.get(a.entityId) ?? { tzDocUrl: null, textDocUrl: null }
    // listAttachments is newest-first — keep the first URL per role
    if (a.role === 'tz' && !current.tzDocUrl) current.tzDocUrl = a.url
    if (a.role === 'text_source' && !current.textDocUrl) current.textDocUrl = a.url
    docsByPage.set(a.entityId, current)
  }

  const matrix: string[][] = [
    [...TEXTS_DOMAIN_SHEET_HEADERS],
    ...pages.map((page) => {
      const docs = docsByPage.get(page.id)
      return mapSitePageToTextsSheetRow({
        id: page.id,
        url: page.url,
        path: page.path,
        tzDocUrl: docs?.tzDocUrl ?? null,
        textDocUrl: docs?.textDocUrl ?? null,
      })
    }),
  ]

  // USER_ENTERED so url / tzDocUrl / textDocUrl become clickable hyperlinks.
  await sheets.clearRange(sheetMeta.id)
  await sheets.writeRange(sheetMeta.id, 'A1', matrix, { valueInputOption: 'USER_ENTERED' })

  let finalMeta = sheetMeta
  try {
    const fresh = await drive.getFile(sheetMeta.id)
    finalMeta = {
      id: fresh.id,
      name: fresh.name,
      mimeType: fresh.mimeType,
      webViewLink: fresh.webViewLink,
      modifiedTime: fresh.modifiedTime,
    }
  }
  catch {
    // Keep sheetMeta if Drive get fails
  }

  const { created: attachmentCreated, attachment } = await ensureDomainSheetAttached({
    projectId: project.id,
    driveFileId: finalMeta.id,
    mimeType: finalMeta.mimeType,
    name: finalMeta.name,
    url: finalMeta.webViewLink,
    role: 'texts_sheet',
  })

  await recordAudit({
    resourceType: 'project',
    resourceId: project.id,
    action: 'edit',
    before: null,
    after: {
      publishDomainSheet: {
        domain: 'texts',
        spreadsheetId: finalMeta.id,
        rowsWritten: pages.length,
        created,
        mappingVersion: TEXTS_DOMAIN_SHEET_MAPPING_VERSION,
      },
    },
    createdBy: userId,
  })

  return successResponse({
    projectId: project.id,
    domain: 'texts' as const,
    spreadsheetId: finalMeta.id,
    spreadsheetUrl: finalMeta.webViewLink,
    spreadsheetName: finalMeta.name,
    created,
    rowsWritten: pages.length,
    mappingVersion: TEXTS_DOMAIN_SHEET_MAPPING_VERSION,
    attachment: attachment ? mapDriveAttachmentToDTO(attachment) : null,
    attachmentCreated,
  })
}

export async function publishDomain(userId: string, payload: PublishDomainSheetPayload) {
  if (payload.domain === 'links') {
    return publishLinksDomain(userId, payload.projectId)
  }
  if (payload.domain === 'keywords') {
    return publishKeywordsDomain(userId, payload.projectId)
  }
  if (payload.domain === 'texts') {
    return publishTextsDomain(userId, payload.projectId)
  }
  throw new NotFoundError('Unknown domain')
}

/** Publish links + keywords + texts, then refresh Master — single Documents UX action. */
export async function syncSheets(userId: string, payload: SyncSheetsPayload) {
  const linksRes = await publishLinksDomain(userId, payload.projectId)
  const keywordsRes = await publishKeywordsDomain(userId, payload.projectId)
  const textsRes = await publishTextsDomain(userId, payload.projectId)
  const masterRes = await refreshMaster(userId, { projectId: payload.projectId })

  const links = linksRes.data!
  const keywords = keywordsRes.data!
  const texts = textsRes.data!
  const master = masterRes.data!

  return successResponse({
    projectId: payload.projectId,
    domains: [
      {
        domain: 'links' as const,
        spreadsheetId: links.spreadsheetId,
        spreadsheetUrl: links.spreadsheetUrl,
        spreadsheetName: links.spreadsheetName,
        created: links.created,
        rowsWritten: links.rowsWritten,
      },
      {
        domain: 'keywords' as const,
        spreadsheetId: keywords.spreadsheetId,
        spreadsheetUrl: keywords.spreadsheetUrl,
        spreadsheetName: keywords.spreadsheetName,
        created: keywords.created,
        rowsWritten: keywords.rowsWritten,
      },
      {
        domain: 'texts' as const,
        spreadsheetId: texts.spreadsheetId,
        spreadsheetUrl: texts.spreadsheetUrl,
        spreadsheetName: texts.spreadsheetName,
        created: texts.created,
        rowsWritten: texts.rowsWritten,
      },
    ],
    master,
  })
}

function statusForUrl(url: string | null | undefined): MasterSheetSection['status'] {
  return url ? 'linked' : 'not_published'
}

export async function refreshMaster(userId: string, payload: RefreshMasterSheetPayload) {
  const { project, drive, connectionId, rootFolderId } = await ensureProjectDriveWorkspace(
    userId,
    payload.projectId,
  )

  const sheets = await getSheetsAdapter(userId, connectionId)
  const refreshedAt = new Date()
  const refreshedAtIso = toIsoRequired(refreshedAt)

  async function resolveExistingSheet(candidate: SheetRef | null): Promise<SheetRef | null> {
    if (!candidate) return null
    try {
      await sheets.readRange(candidate.id, 'A1')
      return candidate
    }
    catch (err) {
      if (!isMissingFile(err)) throw err
      return null
    }
  }

  let sheetMeta: SheetRef | null = project.masterSheetId
    ? {
        id: project.masterSheetId,
        name: MASTER_SHEET_NAME,
        mimeType: SHEET_MIME,
        webViewLink: null,
        modifiedTime: null,
      }
    : null

  sheetMeta = await resolveExistingSheet(sheetMeta)

  if (!sheetMeta) {
    const children = await drive.listChildren(rootFolderId)
    const found = children.find(
      c =>
        c.mimeType === SHEET_MIME
        && c.name.toLowerCase() === MASTER_SHEET_NAME.toLowerCase(),
    )
    sheetMeta = await resolveExistingSheet(found ?? null)
  }

  let created = false
  if (!sheetMeta) {
    const createdSheet = await sheets.createSpreadsheet(MASTER_SHEET_NAME)
    sheetMeta = await drive.moveFileToFolder(createdSheet.id, rootFolderId)
    created = true
  }

  // ru_RU / de_DE / … need `;` in formulas; en_US uses `,`. Wrong sep → #ERROR!
  const formulaSep = sheetFormulaArgSeparator(await sheets.getLocale(sheetMeta.id))

  const tabTitles = MASTER_SHEET_TABS.map(t => t.title)
  const tabsByTitle = await sheets.ensureTabs(sheetMeta.id, [...tabTitles])

  let rootFolderUrl: string | null = null
  try {
    const root = await drive.getFolder(rootFolderId)
    rootFolderUrl = root.webViewLink
  }
  catch {
    rootFolderUrl = null
  }

  const attachments = await attachmentRepo.listAttachments({ projectId: project.id })
  const projectSheets = attachments.filter(
    a => a.entityType === 'project' && a.entityId === project.id && a.mimeType === SHEET_MIME,
  )
  const linksSheet = projectSheets.find(a => a.role === 'links_sheet') ?? null
  const keywordsSheet = projectSheets.find(a => a.role === 'keywords_sheet') ?? null
  const textsSheet = projectSheets.find(a => a.role === 'texts_sheet') ?? null
  const metaSheet = projectSheets.find(a => a.role === 'meta_source') ?? null

  type SectionRow = {
    section: MasterSheetSection
    updatedAt: string
  }

  const bySection = new Map<string, SectionRow[]>()
  function pushRow(section: MasterSheetSection, updatedAt = '') {
    const list = bySection.get(section.section) ?? []
    list.push({ section, updatedAt })
    bySection.set(section.section, list)
  }

  pushRow({
    section: 'project',
    label: project.name || 'Project',
    status: statusForUrl(rootFolderUrl),
    url: rootFolderUrl,
  }, refreshedAtIso)

  pushRow({
    section: 'links',
    label: linksSheet?.name || LINKS_DOMAIN_SHEET_NAME,
    status: statusForUrl(linksSheet?.url),
    url: linksSheet?.url ?? null,
  }, linksSheet ? toIsoRequired(linksSheet.updatedAt) : '')

  pushRow({
    section: 'semantics',
    label: keywordsSheet?.name || KEYWORDS_DOMAIN_SHEET_NAME,
    status: statusForUrl(keywordsSheet?.url),
    url: keywordsSheet?.url ?? null,
  }, keywordsSheet ? toIsoRequired(keywordsSheet.updatedAt) : '')

  pushRow({
    section: 'texts',
    label: textsSheet?.name || TEXTS_DOMAIN_SHEET_NAME,
    status: statusForUrl(textsSheet?.url),
    url: textsSheet?.url ?? null,
  }, textsSheet ? toIsoRequired(textsSheet.updatedAt) : '')

  pushRow({
    section: 'meta',
    label: metaSheet?.name || 'pages-meta',
    status: statusForUrl(metaSheet?.url),
    url: metaSheet?.url ?? null,
  }, metaSheet ? toIsoRequired(metaSheet.updatedAt) : '')

  const { rows: projectReports } = await reportRepo.listReports({
    projectId: project.id,
    page: 1,
    limit: MASTER_REPORT_ROWS_CAP,
  })
  for (const report of projectReports) {
    const label = report.title?.trim()
      || `Report ${report.periodStart} – ${report.periodEnd}`
    pushRow({
      section: 'reports',
      label,
      status: statusForUrl(report.driveUrl),
      url: report.driveUrl ?? null,
    }, report.readyAt ? toIsoRequired(report.readyAt) : toIsoRequired(report.updatedAt))
  }
  if (projectReports.length === 0) {
    pushRow({
      section: 'reports',
      label: 'reports/',
      status: 'not_published',
      url: null,
    })
  }

  const textDocs = attachments.filter(
    a =>
      a.role === 'text_source'
      && a.entityType === 'site-page'
      && (a.mimeType === DOC_MIME || a.url != null),
  )
  const shownDocs = textDocs.slice(0, MASTER_DOC_ROWS_CAP)
  for (const doc of shownDocs) {
    pushRow({
      section: 'docs',
      label: doc.name,
      status: statusForUrl(doc.url),
      url: doc.url ?? null,
    }, toIsoRequired(doc.updatedAt))
  }
  const overflow = textDocs.length - shownDocs.length
  if (overflow > 0) {
    pushRow({
      section: 'docs',
      label: `+${overflow} more in Drive text/`,
      status: 'linked',
      url: null,
    })
  }

  const sections: MasterSheetSection[] = []
  let rowsWritten = 0

  // Index overview — one summary row per domain section
  const indexTab = tabsByTitle.get('Index')
  if (!indexTab) throw new AppError('Master Index tab missing', 500)

  const indexRows: string[][] = []
  const indexStatuses: string[] = []
  for (const tab of MASTER_SHEET_TABS) {
    if (tab.key === 'index') continue
    const tabMeta = tabsByTitle.get(tab.title)
    if (!tabMeta) throw new AppError(`Master tab "${tab.title}" missing`, 500)

    const rows = bySection.get(tab.key) ?? []
    const primary = rows[0]?.section
    const updatedAt = rows[0]?.updatedAt ?? ''
    const summary: MasterSheetSection = primary ?? {
      section: tab.key,
      label: tab.title,
      status: 'not_published',
      url: null,
    }
    const items = tab.key === 'docs' || tab.key === 'reports'
      ? String(rows.length)
      : (summary.label || tab.title)

    // Index → jump to the section tab inside this workbook (not external Drive URLs)
    indexRows.push([
      summary.section,
      sheetTabHyperlinkFormula(tabMeta.sheetId, tab.title, formulaSep),
      summary.status,
      updatedAt,
      items,
    ])
    indexStatuses.push(summary.status)
    sections.push({
      ...summary,
      label: tab.title,
      url: summary.url,
    })
  }

  const indexMatrix: string[][] = [[...MASTER_INDEX_HEADERS], ...indexRows]
  await sheets.clearRange(sheetMeta.id, `'Index'!A:Z`)
  await sheets.writeRange(sheetMeta.id, `'Index'!A1`, indexMatrix, {
    valueInputOption: 'USER_ENTERED',
  })
  await sheets.formatMasterTab(sheetMeta.id, {
    sheetId: indexTab.sheetId,
    rowCount: indexMatrix.length,
    columnCount: MASTER_INDEX_HEADERS.length,
    statusColumnIndex: 2,
    statusValues: indexStatuses,
    linkColumnIndex: 1,
  })
  rowsWritten += indexRows.length

  // One tab per section — link column = friendly name + real hyperlink (not a formula)
  for (const tab of MASTER_SHEET_TABS) {
    if (tab.key === 'index') continue
    const tabMeta = tabsByTitle.get(tab.title)
    if (!tabMeta) throw new AppError(`Master tab "${tab.title}" missing`, 500)

    const rows = bySection.get(tab.key) ?? []
    const linkCells: Array<{ rowIndex: number; columnIndex: number; label: string; url: string }> = []
    const dataRows = rows.map(({ section, updatedAt }, i) => {
      const label = section.label || tab.title
      if (section.url) {
        linkCells.push({
          rowIndex: i + 1, // +1 header
          columnIndex: 1,
          label,
          url: section.url,
        })
      }
      // Anchor text in link col (copyable name); URL applied via setHyperlinkCells
      return [label, section.url ? label : '', section.status, updatedAt]
    })
    // Empty placeholder so the tab isn't blank
    if (dataRows.length === 0) {
      dataRows.push(['—', '', 'not_published', ''])
    }

    const matrix: string[][] = [[...MASTER_SECTION_HEADERS], ...dataRows]
    const quoted = `'${tab.title.replace(/'/g, "''")}'`
    await sheets.clearRange(sheetMeta.id, `${quoted}!A:Z`)
    await sheets.writeRange(sheetMeta.id, `${quoted}!A1`, matrix, {
      valueInputOption: 'USER_ENTERED',
    })
    await sheets.formatMasterTab(sheetMeta.id, {
      sheetId: tabMeta.sheetId,
      rowCount: matrix.length,
      columnCount: MASTER_SECTION_HEADERS.length,
      statusColumnIndex: 2,
      statusValues: dataRows.map(r => r[2] ?? ''),
      linkColumnIndex: 1,
    })
    if (linkCells.length > 0) {
      await sheets.setHyperlinkCells(sheetMeta.id, tabMeta.sheetId, linkCells)
    }
    rowsWritten += dataRows.length
  }

  let finalMeta = sheetMeta
  try {
    const fresh = await drive.getFile(sheetMeta.id)
    finalMeta = {
      id: fresh.id,
      name: fresh.name,
      mimeType: fresh.mimeType,
      webViewLink: fresh.webViewLink,
      modifiedTime: fresh.modifiedTime,
    }
  }
  catch {
    // Sheets write already succeeded
  }

  if (project.masterSheetId !== finalMeta.id) {
    await projectRepo.updateProject(project.id, {
      masterSheetId: finalMeta.id,
      updatedAt: refreshedAt,
    })
  }
  else {
    await projectRepo.updateProject(project.id, { updatedAt: refreshedAt })
  }

  await recordAudit({
    resourceType: 'project',
    resourceId: project.id,
    action: 'edit',
    before: null,
    after: {
      refreshMaster: {
        spreadsheetId: finalMeta.id,
        created,
        rowsWritten,
        mappingVersion: MASTER_SHEET_MAPPING_VERSION,
        tabs: tabTitles,
      },
    },
    createdBy: userId,
  })

  return successResponse({
    projectId: project.id,
    spreadsheetId: finalMeta.id,
    spreadsheetUrl: finalMeta.webViewLink,
    spreadsheetName: finalMeta.name,
    created,
    rowsWritten,
    mappingVersion: MASTER_SHEET_MAPPING_VERSION,
    refreshedAt: refreshedAtIso,
    sections,
  })
}
