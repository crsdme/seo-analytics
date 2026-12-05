import {
  DRIVE_FOLDER_TEMPLATE,
  parseDriveFolderId,
  successResponse,
  type BindDrivePayload,
  type EnsureDriveTreePayload,
  type GenerateDriveTemplatesPayload,
  type GetDriveListPayload,
} from '@seo/shared'
import {
  getDriveAdapter,
  getFolderWithAccessToken,
  getSheetsAdapter,
  listConnections,
} from '../integrations/google/index.js'
import { hasSheetsWriteScope } from '../integrations/google/scopes.js'
import { mapProjectToDTO } from '../mappers/project.mapper.js'
import * as attachmentRepo from '../repositories/drive-attachment.repository.js'
import * as projectRepo from '../repositories/project.repository.js'
import * as sitePageRepo from '../repositories/site-page.repository.js'
import { AppError, ForbiddenError, NotFoundError } from '../utils/errors.js'
import { recordAudit } from './audit-log.service.js'

const SHEET_MIME = 'application/vnd.google-apps.spreadsheet'
const META_HEADERS = ['url', 'path', 'title', 'description', 'h1'] as const

const FOLDER_MIME = 'application/vnd.google-apps.folder'

async function assertProjectOwner(projectId: string, userId: string) {
  const project = await projectRepo.findProjectById(projectId)
  if (!project) throw new NotFoundError('Project not found')
  if (project.ownerId !== userId) throw new ForbiddenError()
  return project
}

function isDriveNotFound(err: unknown): boolean {
  return err instanceof AppError && /not found|404|File not found|not accessible|insufficient/i.test(err.message)
}

async function resolveDriveConnectionId(
  userId: string,
  project: Awaited<ReturnType<typeof assertProjectOwner>>,
): Promise<string> {
  const connections = await listConnections(userId)
  const preferred = connections.find(c => c.hasDrive && c.hasSheetsWrite)
    ?? connections.find(c => c.hasDrive)
    ?? connections.find(c => c.id === project.googleConnectionId)
    ?? connections[0]
  if (!preferred?.hasDrive) {
    throw new AppError('Reconnect Google with Drive file scope (drive.file)', 400)
  }
  return preferred.id
}

/**
 * Ensure project has a live Drive root + starter subfolders.
 * If driveFolderId is missing or deleted in Google — create a new root and clear stale attaches.
 */
/** Ensure project has a live Drive root + starter subfolders (shared by Drive + Sheets publish). */
export async function ensureProjectDriveWorkspace(
  userId: string,
  projectId: string,
  options?: { ensureTemplate?: boolean },
) {
  let project = await assertProjectOwner(projectId, userId)
  const connectionId = await resolveDriveConnectionId(userId, project)
  const drive = await getDriveAdapter(userId, connectionId)

  let rootAlive = false
  if (project.driveFolderId) {
    try {
      await drive.getFolder(project.driveFolderId)
      rootAlive = true
    }
    catch (err) {
      if (!isDriveNotFound(err)) throw err
    }
  }

  let rootCreated = false
  if (!rootAlive) {
    const folder = await drive.createFolder((project.name || 'Project').slice(0, 200))
    const stale = await attachmentRepo.listAttachments({ projectId: project.id })
    if (stale.length > 0) {
      await attachmentRepo.removeMany(stale.map(a => a.id))
    }
    const row = await projectRepo.updateProject(project.id, {
      driveFolderId: folder.id,
      masterSheetId: null,
      googleConnectionId: connectionId,
      updatedAt: new Date(),
    })
    if (!row) throw new NotFoundError('Project not found')
    project = row
    rootCreated = true
  }
  else if (project.googleConnectionId !== connectionId) {
    const row = await projectRepo.updateProject(project.id, {
      googleConnectionId: connectionId,
      updatedAt: new Date(),
    })
    if (row) project = row
  }

  const rootFolderId = project.driveFolderId
  if (!rootFolderId) throw new AppError('Failed to provision Drive root', 500)

  const ensureTemplate = options?.ensureTemplate !== false
  const tree = ensureTemplate
    ? await drive.ensureChildFolders(rootFolderId, DRIVE_FOLDER_TEMPLATE)
    : { created: [] as Awaited<ReturnType<typeof drive.ensureChildFolders>>['created'], existing: [] as Awaited<ReturnType<typeof drive.ensureChildFolders>>['existing'] }

  return { project, drive, connectionId, rootFolderId, tree, rootCreated }
}

function toFolderRef(meta: { id: string; name: string; webViewLink: string | null }) {
  return {
    id: meta.id,
    name: meta.name,
    webViewLink: meta.webViewLink,
  }
}

function toDriveItem(meta: {
  id: string
  name: string
  mimeType: string
  webViewLink: string | null
  modifiedTime: string | null
}) {
  return {
    id: meta.id,
    name: meta.name,
    mimeType: meta.mimeType,
    isFolder: meta.mimeType === FOLDER_MIME,
    webViewLink: meta.webViewLink,
    modifiedTime: meta.modifiedTime,
  }
}

export async function bindFolder(userId: string, payload: BindDrivePayload) {
  const project = await assertProjectOwner(payload.projectId, userId)
  const connectionId = payload.connectionId ?? project.googleConnectionId ?? undefined
  const drive = await getDriveAdapter(userId, connectionId)

  const shouldCreate = payload.create || !payload.folderId
  let folder
  let created = false

  if (shouldCreate) {
    const name = (payload.folderName?.trim() || project.name).slice(0, 200)
    folder = await drive.createFolder(name)
    created = true
  }
  else {
    const folderId = parseDriveFolderId(payload.folderId!)
    if (!folderId) throw new AppError('Invalid Drive folder id or URL', 400)
    // Prefer the picker access token so we read the folder with the same grant moment.
    folder = payload.pickerAccessToken
      ? await getFolderWithAccessToken(payload.pickerAccessToken, folderId)
      : await drive.getFolder(folderId)
  }

  const row = await projectRepo.updateProject(project.id, {
    driveFolderId: folder.id,
    googleConnectionId: connectionId ?? project.googleConnectionId,
    updatedAt: new Date(),
  })
  if (!row) throw new NotFoundError('Project not found')

  await recordAudit({
    resourceType: 'project',
    resourceId: row.id,
    action: 'edit',
    before: project,
    after: row,
    createdBy: userId,
  })

  return successResponse({
    project: mapProjectToDTO(row),
    folder: toFolderRef(folder),
    created,
  })
}

export async function listFolder(userId: string, payload: GetDriveListPayload) {
  const { project, drive, rootFolderId, rootCreated } = await ensureProjectDriveWorkspace(
    userId,
    payload.projectId,
  )

  let parentId = payload.parentId ?? rootFolderId
  let parent
  try {
    parent = await drive.getFolder(parentId)
  }
  catch (err) {
    if (!isDriveNotFound(err) || parentId === rootFolderId) throw err
    // Nested folder deleted — fall back to project root
    parentId = rootFolderId
    parent = await drive.getFolder(parentId)
  }
  const items = await drive.listChildren(parentId)

  return successResponse({
    projectId: project.id,
    rootFolderId,
    parentId,
    parent: toFolderRef(parent),
    items: items.map(toDriveItem),
    template: [...DRIVE_FOLDER_TEMPLATE],
    autoProvisioned: rootCreated,
  })
}

export async function ensureTree(userId: string, payload: EnsureDriveTreePayload) {
  const { project, rootFolderId, tree, rootCreated } = await ensureProjectDriveWorkspace(
    userId,
    payload.projectId,
  )

  return successResponse({
    projectId: project.id,
    rootFolderId,
    created: tree.created.map(toFolderRef),
    existing: tree.existing.map(toFolderRef),
    template: [...DRIVE_FOLDER_TEMPLATE],
    autoProvisioned: rootCreated,
  })
}

function sanitizeDocName(path: string): string {
  const cleaned = path.replace(/^\/+|\/+$/g, '').replace(/\//g, ' › ') || 'home'
  const base = `${cleaned} — text`.slice(0, 180)
  return base.replace(/[\\/:*?"<>|]/g, '-')
}

/** Text Doc is body-only; meta lives in the project pages-meta Sheet. */
function buildTextDocBody(seedExcerpt: string | null): string {
  const seed = seedExcerpt?.trim()
  return seed && seed.length > 0 ? `${seed}\n` : '\n'
}

async function ensureAttached(input: {
  projectId: string
  driveFileId: string
  mimeType: string
  name: string
  url: string | null
  role: 'meta_source' | 'text_source'
  entityType: 'project' | 'site-page'
  entityId: string
}): Promise<boolean> {
  const existing = await attachmentRepo.findDuplicate({
    projectId: input.projectId,
    driveFileId: input.driveFileId,
    role: input.role,
    entityType: input.entityType,
    entityId: input.entityId,
  })
  if (existing) return false
  await attachmentRepo.create({
    projectId: input.projectId,
    driveFileId: input.driveFileId,
    mimeType: input.mimeType,
    name: input.name,
    url: input.url,
    role: input.role,
    entityType: input.entityType,
    entityId: input.entityId,
  })
  return true
}

export async function generateTemplates(userId: string, payload: GenerateDriveTemplatesPayload) {
  if (!payload.createMetaSheet && !payload.createTextDocs) {
    throw new AppError('Nothing to generate', 400)
  }

  const { project, drive, connectionId, tree } = await ensureProjectDriveWorkspace(
    userId,
    payload.projectId,
  )

  const pages = await sitePageRepo.findByIds(payload.sitePageIds)
  if (pages.length === 0) throw new NotFoundError('Site page not found')
  for (const page of pages) {
    if (page.projectId !== project.id) {
      throw new AppError('Site page does not belong to this project', 400)
    }
  }

  if (payload.createMetaSheet) {
    const connections = await listConnections(userId)
    const conn = connections.find(c => c.id === connectionId)
    if (!conn || !hasSheetsWriteScope(conn.scopes)) {
      throw new AppError(
        'Reconnect Google with Sheets write access (spreadsheets), then try again',
        400,
      )
    }
  }

  const byName = new Map(
    [...tree.created, ...tree.existing].map(f => [f.name, f] as const),
  )
  const metaFolder = byName.get('meta')
  const textFolder = byName.get('text')
  if (!metaFolder || !textFolder) {
    throw new AppError('Failed to ensure meta/text Drive folders', 500)
  }

  let metaSheetId: string | null = null
  let metaSheetCreated = false
  let metaRowsUpserted = 0
  let textDocsCreated = 0
  let textDocsSkipped = 0
  let attachmentsCreated = 0

  const pageMeta = new Map<string, {
    title: string | null
    description: string | null
    h1: string | null
    textExcerpt: string | null
  }>()
  for (const page of pages) {
    const snap = await sitePageRepo.findLatestSnapshot(page.id)
    pageMeta.set(page.id, {
      title: snap?.title ?? null,
      description: snap?.metaDescription ?? null,
      h1: snap?.h1 ?? null,
      textExcerpt: snap?.textExcerpt ?? null,
    })
  }

  if (payload.createMetaSheet) {
    const sheets = await getSheetsAdapter(userId, connectionId)
    const existingProjectMeta = (
      await attachmentRepo.listAttachments({
        projectId: project.id,
        entityType: 'project',
        entityId: project.id,
        role: 'meta_source',
      })
    ).find(a => a.mimeType === SHEET_MIME)

    type SheetRef = {
      id: string
      name: string
      mimeType: string
      webViewLink: string | null
      modifiedTime: string | null
    }

    const isMissingFile = (err: unknown) =>
      err instanceof AppError && /not found|404|File not found/i.test(err.message)

    async function resolveExistingSheet(candidate: SheetRef | null): Promise<SheetRef | null> {
      if (!candidate) return null
      try {
        // Sheets API must see the file; Drive get alone is not enough.
        await sheets.readRange(candidate.id, 'A1')
        return candidate
      }
      catch (err) {
        if (!isMissingFile(err)) throw err
        return null
      }
    }

    let sheetMeta: SheetRef | null = existingProjectMeta
      ? {
          id: existingProjectMeta.driveFileId,
          name: existingProjectMeta.name,
          mimeType: existingProjectMeta.mimeType,
          webViewLink: existingProjectMeta.url,
          modifiedTime: null,
        }
      : null

    sheetMeta = await resolveExistingSheet(sheetMeta)

    // Stale DB attach (deleted Sheet) → drop it so we can recreate
    if (!sheetMeta && existingProjectMeta) {
      await attachmentRepo.removeMany([existingProjectMeta.id])
    }

    // Reuse orphan Sheet already sitting in meta/ (only if Sheets can open it)
    if (!sheetMeta) {
      const metaChildren = await drive.listChildren(metaFolder.id)
      const found = metaChildren.find(
        c => c.mimeType === SHEET_MIME && c.name.toLowerCase() === 'pages-meta',
      )
      sheetMeta = await resolveExistingSheet(found ?? null)
    }

    if (!sheetMeta) {
      // Create via Sheets API, then move into meta/ (avoids Drive→Sheets "File not found")
      const created = await sheets.createSpreadsheet('pages-meta')
      const moved = await drive.moveFileToFolder(created.id, metaFolder.id)
      sheetMeta = moved
      metaSheetCreated = true
    }
    metaSheetId = sheetMeta.id

    let existingRows: string[][] = []
    try {
      existingRows = await sheets.readRange(sheetMeta.id)
    }
    catch (err) {
      if (!isMissingFile(err)) throw err
      // Race / permission glitch — recreate once
      const created = await sheets.createSpreadsheet('pages-meta')
      sheetMeta = await drive.moveFileToFolder(created.id, metaFolder.id)
      metaSheetId = sheetMeta.id
      metaSheetCreated = true
      existingRows = []
    }

    const header = existingRows[0]?.map(c => c.trim().toLowerCase()) ?? []
    const hasHeader = META_HEADERS.every((h, i) => header[i] === h)
    const dataRows = hasHeader ? existingRows.slice(1) : []
    const byUrl = new Map<string, number>()
    for (let i = 0; i < dataRows.length; i++) {
      const url = (dataRows[i]?.[0] ?? '').trim().toLowerCase()
      if (url) byUrl.set(url, i)
    }

    for (const page of pages) {
      const meta = pageMeta.get(page.id)!
      const row = [
        page.url,
        page.path,
        meta.title ?? '',
        meta.description ?? '',
        meta.h1 ?? '',
      ]
      const key = page.url.trim().toLowerCase()
      const idx = byUrl.get(key)
      if (idx != null) dataRows[idx] = row
      else {
        byUrl.set(key, dataRows.length)
        dataRows.push(row)
      }
      metaRowsUpserted += 1
    }

    // USER_ENTERED so url column auto-links (RAW stays plain text until cell edit).
    await sheets.writeRange(sheetMeta.id, 'A1', [[...META_HEADERS], ...dataRows], {
      valueInputOption: 'USER_ENTERED',
    })

    if (await ensureAttached({
      projectId: project.id,
      driveFileId: sheetMeta.id,
      mimeType: sheetMeta.mimeType,
      name: sheetMeta.name,
      url: sheetMeta.webViewLink,
      role: 'meta_source',
      entityType: 'project',
      entityId: project.id,
    })) {
      attachmentsCreated += 1
    }
  }

  if (payload.createTextDocs) {
    for (const page of pages) {
      const existingText = (
        await attachmentRepo.listAttachments({
          projectId: project.id,
          entityType: 'site-page',
          entityId: page.id,
          role: 'text_source',
        })
      )[0]
      if (existingText) {
        textDocsSkipped += 1
        continue
      }

      const meta = pageMeta.get(page.id)!
      const doc = await drive.createGoogleDoc(
        sanitizeDocName(page.path),
        buildTextDocBody(meta.textExcerpt),
        textFolder.id,
      )
      textDocsCreated += 1
      if (await ensureAttached({
        projectId: project.id,
        driveFileId: doc.id,
        mimeType: doc.mimeType,
        name: doc.name,
        url: doc.webViewLink,
        role: 'text_source',
        entityType: 'site-page',
        entityId: page.id,
      })) {
        attachmentsCreated += 1
      }
    }
  }

  await recordAudit({
    resourceType: 'project',
    resourceId: project.id,
    action: 'edit',
    before: null,
    after: {
      generateTemplates: {
        sitePageIds: pages.map(p => p.id),
        metaSheetId,
        textDocsCreated,
      },
    },
    createdBy: userId,
  })

  return successResponse({
    projectId: project.id,
    metaSheetId,
    metaSheetCreated,
    metaRowsUpserted,
    textDocsCreated,
    textDocsSkipped,
    attachmentsCreated,
  })
}
