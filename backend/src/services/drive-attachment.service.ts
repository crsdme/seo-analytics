import {
  parseDriveFileId,
  successResponse,
  type AttachDriveAttachmentPayload,
  type DetachDriveAttachmentsPayload,
  type GetDriveAttachmentsPayload,
} from '@seo/shared'
import { getDriveAdapter, getFileWithAccessToken } from '../integrations/google/index.js'
import { mapDriveAttachmentToDTO } from '../mappers/drive-attachment.mapper.js'
import * as attachmentRepo from '../repositories/drive-attachment.repository.js'
import * as projectRepo from '../repositories/project.repository.js'
import * as sitePageRepo from '../repositories/site-page.repository.js'
import { AppError, ForbiddenError, NotFoundError } from '../utils/errors.js'
import { recordAudit } from './audit-log.service.js'

const FOLDER_MIME = 'application/vnd.google-apps.folder'

async function assertProjectOwner(projectId: string, userId: string) {
  const project = await projectRepo.findProjectById(projectId)
  if (!project) throw new NotFoundError('Project not found')
  if (project.ownerId !== userId) throw new ForbiddenError()
  return project
}

async function assertEntityBelongsToProject(
  projectId: string,
  entityType: AttachDriveAttachmentPayload['entityType'],
  entityId: string | undefined,
) {
  if (!entityType || !entityId) return
  if (entityType === 'project') {
    if (entityId !== projectId) {
      throw new AppError('entityId must match projectId for project attachments', 400)
    }
    return
  }
  if (entityType === 'site-page') {
    const page = await sitePageRepo.findById(entityId)
    if (!page || page.projectId !== projectId) {
      throw new NotFoundError('Site page not found in this project')
    }
    return
  }
  // keyword / link attach targets are accepted for later stages; ownership checked lightly later.
}

export async function getAttachments(userId: string, payload: GetDriveAttachmentsPayload) {
  await assertProjectOwner(payload.projectId, userId)
  const rows = await attachmentRepo.listAttachments({
    projectId: payload.projectId,
    entityType: payload.entityType,
    entityId: payload.entityId,
    role: payload.role,
  })
  return successResponse({
    items: rows.map(mapDriveAttachmentToDTO),
  })
}

export async function attach(userId: string, payload: AttachDriveAttachmentPayload) {
  const project = await assertProjectOwner(payload.projectId, userId)
  await assertEntityBelongsToProject(payload.projectId, payload.entityType, payload.entityId)

  const driveFileId = parseDriveFileId(payload.driveFileId)
  if (!driveFileId) throw new AppError('Invalid Drive file id or URL', 400)

  const connectionId = payload.connectionId ?? project.googleConnectionId ?? undefined
  const meta = payload.pickerAccessToken
    ? await getFileWithAccessToken(payload.pickerAccessToken, driveFileId)
    : await (await getDriveAdapter(userId, connectionId)).getFile(driveFileId)

  if (meta.mimeType === FOLDER_MIME) {
    throw new AppError('Cannot attach a folder — pick a file', 400)
  }

  const entityType = payload.entityType ?? null
  const entityId = payload.entityId ?? null

  const existing = await attachmentRepo.findDuplicate({
    projectId: payload.projectId,
    driveFileId: meta.id,
    role: payload.role,
    entityType,
    entityId,
  })
  if (existing) {
    return successResponse(mapDriveAttachmentToDTO(existing), 'Already attached')
  }

  const row = await attachmentRepo.create({
    projectId: payload.projectId,
    driveFileId: meta.id,
    mimeType: meta.mimeType,
    name: meta.name,
    url: meta.webViewLink,
    role: payload.role,
    entityType,
    entityId,
  })

  await recordAudit({
    resourceType: 'drive-attachment',
    resourceId: row.id,
    action: 'create',
    before: null,
    after: row,
    createdBy: userId,
  })

  return successResponse(mapDriveAttachmentToDTO(row), 'Attached', 201)
}

export async function detach(userId: string, payload: DetachDriveAttachmentsPayload) {
  const existing = await attachmentRepo.findByIds(payload.ids)
  if (existing.length === 0) throw new NotFoundError('Attachment not found')

  const projectIds = [...new Set(existing.map(row => row.projectId))]
  for (const projectId of projectIds) {
    await assertProjectOwner(projectId, userId)
  }

  const rows = await attachmentRepo.removeMany(payload.ids)
  for (const row of rows) {
    await recordAudit({
      resourceType: 'drive-attachment',
      resourceId: row.id,
      action: 'remove',
      before: row,
      after: null,
      createdBy: userId,
    })
  }

  return successResponse(rows.map(mapDriveAttachmentToDTO), 'Detached')
}
