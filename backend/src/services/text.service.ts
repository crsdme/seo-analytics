import { randomUUID } from 'node:crypto'
import {
  formatTextBriefForCopy,
  isBlankTextDocumentTitle,
  resolveTextDocumentTitle,
  runTextCheck,
  successResponse,
  textBriefSchema,
  type CreateTextDocumentPayload,
  type EnsureTextDocumentPayload,
  type GetTextDocumentPayload,
  type GetTextDraftPayload,
  type ImportTextUrlPayload,
  type ListTextDocumentsPayload,
  type ListTextRevisionsPayload,
  type PushTextDocumentDrivePayload,
  type PushTextDrivePayload,
  type RestoreTextRevisionPayload,
  type SaveTextDocumentPayload,
  type SaveTextDraftPayload,
  type SuggestInternalLinksPayload,
  type TextBriefPayload,
  type TextCheckPayload,
  type TextDraftDTO,
} from '@seo/shared'
import {
  mapTextDocumentListItem,
  mapTextDocumentToDTO,
  mapTextRevisionToDTO,
} from '../mappers/text-document.mapper.js'
import { enqueueSitePageReferenceSyncs } from '../queue/site-page-reference-sync.queue.js'
import { enqueueTextImportUrl } from '../queue/text-import-url.queue.js'
import * as attachmentRepo from '../repositories/drive-attachment.repository.js'
import * as sitePageRepo from '../repositories/site-page.repository.js'
import * as textDocRepo from '../repositories/text-document.repository.js'
import { toIso } from '../utils/dates.js'
import { AppError, NotFoundError } from '../utils/errors.js'
import { recordAudit } from './audit-log.service.js'
import { ensureProjectDriveWorkspace } from './drive.service.js'
import { assertProjectAccess } from './project-access.service.js'

function sanitizeDocName(path: string, custom?: string): string {
  if (custom?.trim()) {
    return custom.trim().slice(0, 180).replace(/[\\/:*?"<>|]/g, '-')
  }
  const cleaned = path.replace(/^\/+|\/+$/g, '').replace(/\//g, ' › ') || 'home'
  return `${cleaned} — text`.slice(0, 180).replace(/[\\/:*?"<>|]/g, '-')
}

/** Drive file name for a Text Editor document (uses editor title as-is). */
function sanitizeTextDocumentName(title: string): string {
  const cleaned = title.trim().replace(/[\\/:*?"<>|]/g, '-').replace(/\s+/g, ' ').slice(0, 180)
  return cleaned || 'Text Editor'
}

function parseStoredBrief(raw: unknown): TextBriefPayload | null {
  if (raw == null) return null
  const parsed = textBriefSchema.safeParse(raw)
  return parsed.success ? parsed.data : null
}

async function assertPageAccess(sitePageId: string, userId: string) {
  const page = await sitePageRepo.findById(sitePageId)
  if (!page) throw new NotFoundError('Site page not found')
  await assertProjectAccess(page.projectId, userId)
  return page
}

export async function checkText(_userId: string, payload: TextCheckPayload) {
  const report = runTextCheck(payload)
  return successResponse(report)
}

export async function getTextDraft(userId: string, payload: GetTextDraftPayload) {
  const page = await assertPageAccess(payload.sitePageId, userId)
  const dto: TextDraftDTO = {
    sitePageId: page.id,
    projectId: page.projectId,
    brief: parseStoredBrief(page.textBrief),
    draftMarkdown: page.textDraft ?? null,
    updatedAt: toIso(page.textDraftUpdatedAt),
  }
  return successResponse(dto)
}

export async function saveTextDraft(userId: string, payload: SaveTextDraftPayload) {
  const page = await assertPageAccess(payload.sitePageId, userId)
  const now = new Date()
  const updated = await sitePageRepo.update(page.id, {
    textBrief: payload.brief,
    textDraft: payload.draftMarkdown,
    textDraftUpdatedAt: now,
    updatedAt: now,
  })
  if (!updated) throw new NotFoundError('Site page not found')

  await recordAudit({
    resourceType: 'site-page',
    resourceId: page.id,
    action: 'edit',
    before: { textDraftUpdatedAt: page.textDraftUpdatedAt },
    after: { textDraftUpdatedAt: now, textBrief: payload.brief },
    createdBy: userId,
  })

  const dto: TextDraftDTO = {
    sitePageId: updated.id,
    projectId: updated.projectId,
    brief: parseStoredBrief(updated.textBrief),
    draftMarkdown: updated.textDraft ?? null,
    updatedAt: toIso(updated.textDraftUpdatedAt),
  }
  return successResponse(dto)
}

export async function pushTextToDrive(userId: string, payload: PushTextDrivePayload) {
  const page = await assertPageAccess(payload.sitePageId, userId)
  const { project, drive, tree } = await ensureProjectDriveWorkspace(userId, page.projectId)

  const textFolder = [...tree.created, ...tree.existing].find(f => f.name === 'text')
    ?? (await drive.ensureChildFolders(project.driveFolderId!, ['text'])).created[0]
    ?? (await drive.ensureChildFolders(project.driveFolderId!, ['text'])).existing[0]
  if (!textFolder) throw new AppError('Failed to resolve Drive text/ folder', 500)

  const plain = payload.markdown.replace(/\r\n/g, '\n')
  const docName = sanitizeDocName(page.path, payload.name)

  const existing = (
    await attachmentRepo.listAttachments({
      projectId: project.id,
      entityType: 'site-page',
      entityId: page.id,
      role: 'text_source',
    })
  )[0]

  let driveFileId: string
  let url: string | null
  let created = false

  if (existing) {
    try {
      await drive.overwriteGoogleDocPlainText(existing.driveFileId, plain)
      driveFileId = existing.driveFileId
      url = existing.url
    }
    catch {
      // Recreate if Docs overwrite fails (permissions / deleted file).
      const doc = await drive.createGoogleDoc(docName, plain, textFolder.id)
      driveFileId = doc.id
      url = doc.webViewLink
      created = true
      await attachmentRepo.removeMany([existing.id])
      await attachmentRepo.create({
        projectId: project.id,
        driveFileId: doc.id,
        mimeType: doc.mimeType,
        name: doc.name,
        url: doc.webViewLink,
        role: 'text_source',
        entityType: 'site-page',
        entityId: page.id,
      })
    }
  }
  else {
    const doc = await drive.createGoogleDoc(docName, plain, textFolder.id)
    driveFileId = doc.id
    url = doc.webViewLink
    created = true
    await attachmentRepo.create({
      projectId: project.id,
      driveFileId: doc.id,
      mimeType: doc.mimeType,
      name: doc.name,
      url: doc.webViewLink,
      role: 'text_source',
      entityType: 'site-page',
      entityId: page.id,
    })
  }

  // Keep local draft in sync with what we pushed.
  await sitePageRepo.update(page.id, {
    textDraft: payload.markdown,
    textDraftUpdatedAt: new Date(),
    updatedAt: new Date(),
  })

  await recordAudit({
    resourceType: 'site-page',
    resourceId: page.id,
    action: 'edit',
    before: null,
    after: { pushTextDrive: { driveFileId, created } },
    createdBy: userId,
  })

  return successResponse({
    sitePageId: page.id,
    driveFileId,
    url,
    created,
  })
}

async function assertDocumentAccess(documentId: string, userId: string) {
  const doc = await textDocRepo.findById(documentId)
  if (!doc) throw new NotFoundError('Text document not found')
  await assertProjectAccess(doc.projectId, userId)
  return doc
}

export async function listTextDocuments(userId: string, payload: ListTextDocumentsPayload) {
  await assertProjectAccess(payload.projectId, userId)
  const rows = await textDocRepo.listByProject(payload.projectId)
  return successResponse({ items: rows.map(mapTextDocumentListItem) })
}

export async function getTextDocument(userId: string, payload: GetTextDocumentPayload) {
  const doc = await assertDocumentAccess(payload.id, userId)
  return successResponse(mapTextDocumentToDTO(doc))
}

export async function createTextDocument(userId: string, payload: CreateTextDocumentPayload) {
  await assertProjectAccess(payload.projectId, userId)
  if (payload.sitePageId) {
    const page = await sitePageRepo.findById(payload.sitePageId)
    if (!page || page.projectId !== payload.projectId) {
      throw new AppError('Site page not found in project', 400)
    }
    const existing = await textDocRepo.findBySitePageId(payload.sitePageId)
    if (existing) return successResponse(mapTextDocumentToDTO(existing))
  }

  const row = await textDocRepo.create({
    projectId: payload.projectId,
    sitePageId: payload.sitePageId ?? null,
    title: payload.title || 'Untitled',
    status: 'draft',
    brief: {},
    tzMarkdown: '',
    bodyMarkdown: '',
  })

  await recordAudit({
    resourceType: 'site-page',
    resourceId: row.sitePageId ?? row.id,
    action: 'create',
    before: null,
    after: { textDocumentId: row.id },
    createdBy: userId,
  })

  return successResponse(mapTextDocumentToDTO(row), 'Created', 201)
}

/** Get-or-create document for a site page; migrate Stage 25 draft fields once. */
export async function ensureTextDocument(userId: string, payload: EnsureTextDocumentPayload) {
  await assertProjectAccess(payload.projectId, userId)
  const page = await sitePageRepo.findById(payload.sitePageId)
  if (!page || page.projectId !== payload.projectId) {
    throw new AppError('Site page not found in project', 400)
  }

  const existing = await textDocRepo.findBySitePageId(payload.sitePageId)
  if (existing) return successResponse(mapTextDocumentToDTO(existing))

  const brief = parseStoredBrief(page.textBrief) ?? textBriefSchema.parse({})
  const row = await textDocRepo.create({
    projectId: payload.projectId,
    sitePageId: payload.sitePageId,
    title: page.path || 'Untitled',
    status: 'draft',
    brief,
    tzMarkdown: brief.topic
      ? formatTextBriefForCopy(brief)
      : '',
    bodyMarkdown: page.textDraft ?? '',
  })
  return successResponse(mapTextDocumentToDTO(row), 'Created', 201)
}

export async function saveTextDocument(userId: string, payload: SaveTextDocumentPayload) {
  const doc = await assertDocumentAccess(payload.id, userId)
  const patch: Parameters<typeof textDocRepo.update>[1] = {
    updatedAt: new Date(),
  }
  if (payload.title !== undefined) patch.title = payload.title
  if (payload.status !== undefined) patch.status = payload.status
  if (payload.brief !== undefined) patch.brief = payload.brief
  if (payload.tzMarkdown !== undefined) patch.tzMarkdown = payload.tzMarkdown
  if (payload.bodyMarkdown !== undefined) patch.bodyMarkdown = payload.bodyMarkdown
  if (payload.metaTitle !== undefined) patch.metaTitle = payload.metaTitle
  if (payload.metaDescription !== undefined) patch.metaDescription = payload.metaDescription
  if (payload.slug !== undefined) patch.slug = payload.slug
  if (payload.editorPrefs !== undefined) patch.editorPrefs = payload.editorPrefs
  if (payload.sources !== undefined) patch.sources = payload.sources

  const nextBody = payload.bodyMarkdown !== undefined ? payload.bodyMarkdown : doc.bodyMarkdown
  const nextTitle = payload.title !== undefined ? payload.title : doc.title
  patch.title = resolveTextDocumentTitle(nextTitle, nextBody)

  const updated = await textDocRepo.update(doc.id, patch)
  if (!updated) throw new NotFoundError('Text document not found')

  if (payload.createRevision !== false) {
    await textDocRepo.createRevision({
      documentId: updated.id,
      title: updated.title,
      status: updated.status,
      tzMarkdown: updated.tzMarkdown,
      bodyMarkdown: updated.bodyMarkdown,
      metaTitle: updated.metaTitle,
      metaDescription: updated.metaDescription,
      slug: updated.slug,
      createdBy: userId,
    })
  }

  if (updated.sitePageId) {
    await sitePageRepo.update(updated.sitePageId, {
      textBrief: updated.brief,
      textDraft: updated.bodyMarkdown,
      textDraftUpdatedAt: new Date(),
      updatedAt: new Date(),
    })
  }

  return successResponse(mapTextDocumentToDTO(updated))
}

export async function listTextRevisions(userId: string, payload: ListTextRevisionsPayload) {
  await assertDocumentAccess(payload.documentId, userId)
  const rows = await textDocRepo.listRevisions(payload.documentId)
  return successResponse({ items: rows.map(mapTextRevisionToDTO) })
}

export async function restoreTextRevision(userId: string, payload: RestoreTextRevisionPayload) {
  await assertDocumentAccess(payload.documentId, userId)
  const rev = await textDocRepo.findRevision(payload.documentId, payload.revisionId)
  if (!rev) throw new NotFoundError('Revision not found')

  const updated = await textDocRepo.update(payload.documentId, {
    title: rev.title,
    status: rev.status,
    tzMarkdown: rev.tzMarkdown,
    bodyMarkdown: rev.bodyMarkdown,
    metaTitle: rev.metaTitle,
    metaDescription: rev.metaDescription,
    slug: rev.slug,
    updatedAt: new Date(),
  })
  if (!updated) throw new NotFoundError('Text document not found')

  await textDocRepo.createRevision({
    documentId: updated.id,
    title: updated.title,
    status: updated.status,
    tzMarkdown: updated.tzMarkdown,
    bodyMarkdown: updated.bodyMarkdown,
    metaTitle: updated.metaTitle,
    metaDescription: updated.metaDescription,
    slug: updated.slug,
    createdBy: userId,
  })

  return successResponse(mapTextDocumentToDTO(updated))
}

export async function importTextUrl(userId: string, payload: ImportTextUrlPayload) {
  const doc = await assertDocumentAccess(payload.documentId, userId)
  const sourceId = randomUUID()
  const pending = {
    id: sourceId,
    kind: 'url' as const,
    label: payload.url,
    url: payload.url,
    text: '',
    createdAt: new Date().toISOString(),
  }
  const sources = [...(doc.sources ?? []), pending]
  await textDocRepo.update(doc.id, { sources, updatedAt: new Date() })
  await enqueueTextImportUrl({
    documentId: doc.id,
    url: payload.url,
    seedBody: payload.seedBody ?? false,
    sourceId,
  })
  const refreshed = await textDocRepo.findById(doc.id)
  return successResponse({
    document: mapTextDocumentToDTO(refreshed!),
    sourceId,
    status: 'queued' as const,
  })
}

export async function suggestInternalLinks(userId: string, payload: SuggestInternalLinksPayload) {
  await assertProjectAccess(payload.projectId, userId)
  const { rows } = await sitePageRepo.listPages({
    projectId: payload.projectId,
    page: 1,
    limit: 200,
    archived: 'active',
  })
  const lower = payload.markdown.toLowerCase()
  const suggestions = []
  for (const page of rows) {
    const pathToken = page.path.replace(/^\/+|\/+$/g, '').split('/').filter(Boolean).pop() ?? ''
    let reason = ''
    if (pathToken.length >= 4 && lower.includes(pathToken.toLowerCase().replace(/-/g, ' '))) {
      reason = `path token “${pathToken}”`
    }
    else if (page.latestTitle && lower.includes(page.latestTitle.toLowerCase().slice(0, 24))) {
      reason = 'title match'
    }
    if (!reason) continue
    suggestions.push({
      sitePageId: page.id,
      path: page.path,
      url: page.url,
      reason,
    })
    if (suggestions.length >= (payload.limit ?? 15)) break
  }
  // fallback: first N pages if no keyword hits
  if (suggestions.length === 0) {
    for (const page of rows.slice(0, payload.limit ?? 15)) {
      suggestions.push({
        sitePageId: page.id,
        path: page.path,
        url: page.url,
        reason: 'site inventory',
      })
    }
  }
  return successResponse({ items: suggestions })
}

export async function pushTextDocumentDrive(userId: string, payload: PushTextDocumentDrivePayload) {
  const doc = await assertDocumentAccess(payload.documentId, userId)
  const { project, drive, tree } = await ensureProjectDriveWorkspace(userId, doc.projectId)
  const textFolder = [...tree.created, ...tree.existing].find(f => f.name === 'text')
    ?? (await drive.ensureChildFolders(project.driveFolderId!, ['text'])).created[0]
    ?? (await drive.ensureChildFolders(project.driveFolderId!, ['text'])).existing[0]
  if (!textFolder) throw new AppError('Failed to resolve Drive text/ folder', 500)

  const tzMarkdown = doc.tzMarkdown ?? ''
  const textMarkdown = doc.bodyMarkdown ?? ''
  const resolvedTitle = resolveTextDocumentTitle(doc.title, textMarkdown)
  const docName = sanitizeTextDocumentName(resolvedTitle)
  let driveFileId = doc.driveFileId
  let url = doc.driveUrl
  let created = false

  if (driveFileId) {
    try {
      const renamed = await drive.renameFile(driveFileId, docName)
      url = renamed.webViewLink ?? url
      await drive.syncGoogleDocTzTextTabs(driveFileId, { tz: tzMarkdown, text: textMarkdown })
    }
    catch {
      const createdDoc = await drive.createGoogleDoc(docName, ' ', textFolder.id)
      driveFileId = createdDoc.id
      url = createdDoc.webViewLink
      created = true
      await drive.syncGoogleDocTzTextTabs(driveFileId, { tz: tzMarkdown, text: textMarkdown })
    }
  }
  else {
    const createdDoc = await drive.createGoogleDoc(docName, ' ', textFolder.id)
    driveFileId = createdDoc.id
    url = createdDoc.webViewLink
    created = true
    await drive.syncGoogleDocTzTextTabs(driveFileId, { tz: tzMarkdown, text: textMarkdown })
  }

  const updated = await textDocRepo.update(doc.id, {
    driveFileId,
    driveUrl: url,
    ...(isBlankTextDocumentTitle(doc.title) ? { title: resolvedTitle } : {}),
    updatedAt: new Date(),
  })

  if (doc.sitePageId && driveFileId) {
    const existing = (
      await attachmentRepo.listAttachments({
        projectId: project.id,
        entityType: 'site-page',
        entityId: doc.sitePageId,
        role: 'text_source',
      })
    )[0]
    if (!existing) {
      await attachmentRepo.create({
        projectId: project.id,
        driveFileId,
        mimeType: 'application/vnd.google-apps.document',
        name: docName,
        url,
        role: 'text_source',
        entityType: 'site-page',
        entityId: doc.sitePageId,
      })
    }
    else if (
      existing.driveFileId !== driveFileId
      || existing.name !== docName
      || existing.url !== url
    ) {
      await attachmentRepo.update(existing.id, {
        driveFileId,
        mimeType: 'application/vnd.google-apps.document',
        name: docName,
        url,
      })
    }

    await enqueueSitePageReferenceSyncs([doc.sitePageId])
  }

  return successResponse({
    documentId: doc.id,
    driveFileId: driveFileId!,
    url: url ?? null,
    created,
    document: mapTextDocumentToDTO(updated!),
  })
}
