import {
  paginatedMeta,
  successResponse,
  type AuditAction,
  type AuditResourceType,
  type GetAuditLogsPayload,
} from '@seo/shared'
import { mapAuditLogToDTO } from '../mappers/audit-log.mapper.js'
import * as auditLogRepo from '../repositories/audit-log.repository.js'
import { buildAuditChanges } from '../utils/audit-changes.js'

export async function getAuditLogs(payload: GetAuditLogsPayload) {
  const { rows, total } = await auditLogRepo.listAuditLogs({
    page: payload.page,
    limit: payload.limit,
    resourceType: payload.resourceType,
    resourceId: payload.resourceId,
    action: payload.action,
    search: payload.search,
    sort: payload.sort,
  })
  return successResponse({
    items: rows.map(mapAuditLogToDTO),
    meta: paginatedMeta(payload.page, payload.limit, total),
  })
}

export async function recordAudit(input: {
  resourceType: AuditResourceType
  resourceId: string
  action: AuditAction
  before: unknown
  after: unknown
  createdBy?: string
  omit?: Iterable<string>
}) {
  const changes = buildAuditChanges(input.before, input.after, { omit: input.omit })
  if (changes.length === 0) return

  await auditLogRepo.createAuditLog({
    resourceType: input.resourceType,
    resourceId: input.resourceId,
    action: input.action,
    changes,
    createdBy: input.createdBy ?? null,
  })
}
