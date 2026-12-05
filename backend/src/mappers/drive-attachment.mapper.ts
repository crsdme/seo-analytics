import type { DriveAttachmentDTO } from '@seo/shared'
import type { DriveAttachmentRow } from '../db/schema.js'
import { toIsoRequired } from '../utils/dates.js'

export function mapDriveAttachmentToDTO(row: DriveAttachmentRow): DriveAttachmentDTO {
  return {
    id: row.id,
    projectId: row.projectId,
    driveFileId: row.driveFileId,
    mimeType: row.mimeType,
    name: row.name,
    url: row.url ?? null,
    role: row.role,
    entityType: row.entityType ?? null,
    entityId: row.entityId ?? null,
    createdAt: toIsoRequired(row.createdAt),
    updatedAt: toIsoRequired(row.updatedAt),
  }
}
