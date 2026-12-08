import { z } from 'zod'
import { paginationQuerySchema, paginatedMetaSchema } from '../common/pagination.js'

export const auditResourceTypeSchema = z.enum([
  'project',
  'link-category',
  'link',
  'user',
  'user-role',
  'language',
  'site-page',
  'page-group',
  'keyword',
  'keyword-segment',
  'drive-attachment',
  'goal',
  'report',
])

export type AuditResourceType = z.infer<typeof auditResourceTypeSchema>

export const auditActionSchema = z.enum(['create', 'edit', 'remove'])
export type AuditAction = z.infer<typeof auditActionSchema>

export const auditLogChangeSchema = z.object({
  path: z.string(),
  before: z.unknown().optional(),
  after: z.unknown().nullable().optional(),
})

export type AuditLogChange = z.infer<typeof auditLogChangeSchema>

export const auditLogDTOSchema = z.object({
  id: z.string().uuid(),
  resourceType: auditResourceTypeSchema,
  resourceId: z.string().uuid(),
  action: auditActionSchema,
  changes: z.array(auditLogChangeSchema),
  createdBy: z.string().uuid().nullable(),
  createdByName: z.string().nullable().optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
})

export type AuditLogDTO = z.infer<typeof auditLogDTOSchema>

export const getAuditLogsQuerySchema = paginationQuerySchema.extend({
  resourceType: auditResourceTypeSchema.optional(),
  resourceId: z.string().uuid().optional(),
  action: auditActionSchema.optional(),
  search: z.string().optional(),
})

export type GetAuditLogsQuery = z.input<typeof getAuditLogsQuerySchema>
export type GetAuditLogsPayload = z.output<typeof getAuditLogsQuerySchema>

export const getAuditLogsResponseSchema = z.object({
  items: z.array(auditLogDTOSchema),
  meta: paginatedMetaSchema,
})

export type GetAuditLogsResponse = z.infer<typeof getAuditLogsResponseSchema>

export const parseGetAuditLogs = (input: unknown) => getAuditLogsQuerySchema.parse(input)
