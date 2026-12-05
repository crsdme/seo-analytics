import type { AuditAction, AuditLogDTO, AuditResourceType } from '@seo/shared'
import type { AuditLogListRow } from '../repositories/audit-log.repository.js'
import { toIsoRequired } from '../utils/dates.js'

export function mapAuditLogToDTO(row: AuditLogListRow): AuditLogDTO {
  return {
    id: row.id,
    resourceType: row.resourceType as AuditResourceType,
    resourceId: row.resourceId,
    action: row.action as AuditAction,
    changes: row.changes ?? [],
    createdBy: row.createdBy,
    createdByName: row.createdByName,
    createdAt: toIsoRequired(row.createdAt),
    updatedAt: toIsoRequired(row.updatedAt),
  }
}
