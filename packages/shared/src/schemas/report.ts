import { z } from 'zod'
import { paginationQuerySchema, paginatedMetaSchema } from '../common/pagination.js'
import { goalProgressItemSchema } from './goal.js'
import { gscRollingPeriodSchema } from './gsc.js'

export const reportStatusSchema = z.enum(['syncing', 'ready', 'failed'])
export type ReportStatus = z.infer<typeof reportStatusSchema>

export const reportPeriodSchema = z.enum(['7d', '28d'])
export type ReportPeriod = z.infer<typeof reportPeriodSchema>

export const reportKpiBlockSchema = z.object({
  clicks: z.number().optional(),
  impressions: z.number().optional(),
  ctr: z.number().optional(),
  position: z.number().optional(),
  sessions: z.number().optional(),
  totalUsers: z.number().optional(),
  engagedSessions: z.number().optional(),
  engagementRate: z.number().optional(),
})

export type ReportKpiBlock = z.infer<typeof reportKpiBlockSchema>

export const reportLinksBlockSchema = z.object({
  total: z.number().int(),
  ok: z.number().int(),
  missing: z.number().int(),
  error: z.number().int(),
  anchorMismatch: z.number().int(),
  unknown: z.number().int(),
  checking: z.number().int(),
  dofollow: z.number().int(),
  nofollow: z.number().int(),
  dofollowUnknown: z.number().int(),
  serpFound: z.number().int(),
  serpNotFound: z.number().int(),
  serpOther: z.number().int(),
})

export type ReportLinksBlock = z.infer<typeof reportLinksBlockSchema>

export const reportSnapshotSchema = z.object({
  period: reportPeriodSchema,
  periodStart: z.string(),
  periodEnd: z.string(),
  frozenAt: z.string().datetime(),
  gsc: reportKpiBlockSchema.nullable(),
  ga: reportKpiBlockSchema.nullable(),
  links: reportLinksBlockSchema,
  goals: z.array(goalProgressItemSchema),
  pageGoals: z.array(goalProgressItemSchema),
})

export type ReportSnapshot = z.infer<typeof reportSnapshotSchema>

export const reportDTOSchema = z.object({
  id: z.string().uuid(),
  projectId: z.string().uuid(),
  createdBy: z.string().uuid().nullable(),
  period: reportPeriodSchema,
  periodStart: z.string(),
  periodEnd: z.string(),
  status: reportStatusSchema,
  title: z.string().nullable(),
  syncError: z.string().nullable(),
  snapshot: reportSnapshotSchema.nullable(),
  driveFileId: z.string().nullable(),
  driveUrl: z.string().nullable(),
  readyAt: z.string().datetime().nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
})

export type ReportDTO = z.infer<typeof reportDTOSchema>

export const getReportsQuerySchema = paginationQuerySchema.extend({
  projectId: z.string().uuid(),
})

export type GetReportsQuery = z.input<typeof getReportsQuerySchema>
export type GetReportsPayload = z.output<typeof getReportsQuerySchema>

export const getReportsResponseSchema = z.object({
  items: z.array(reportDTOSchema),
  meta: paginatedMetaSchema,
})

export type GetReportsResponse = z.infer<typeof getReportsResponseSchema>

export const getReportOneQuerySchema = z.object({
  id: z.string().uuid(),
})

export type GetReportOnePayload = z.output<typeof getReportOneQuerySchema>

export const createReportBodySchema = z.object({
  projectId: z.string().uuid({ message: 'Выберите проект' }),
  period: reportPeriodSchema.default('28d'),
  title: z.string().max(200).nullable().optional(),
})

export type CreateReportPayload = z.output<typeof createReportBodySchema>

export const removeReportBodySchema = z.object({
  ids: z.array(z.string().uuid()).min(1),
})

export type RemoveReportPayload = z.output<typeof removeReportBodySchema>

export const publishReportBodySchema = z.object({
  id: z.string().uuid(),
})

export type PublishReportPayload = z.output<typeof publishReportBodySchema>

export const parsePublishReport = (input: unknown) => publishReportBodySchema.parse(input)

/** Re-freeze snapshot from current DB (e.g. after adding a missed link). */
export const refreshReportBodySchema = z.object({
  id: z.string().uuid(),
})

export type RefreshReportPayload = z.output<typeof refreshReportBodySchema>

export const parseRefreshReport = (input: unknown) => refreshReportBodySchema.parse(input)

/** Keep rolling period compatible with GSC/GA enqueue. */
export const reportPeriodToGscPeriod = reportPeriodSchema
export type ReportGscPeriod = z.infer<typeof gscRollingPeriodSchema>

export const parseGetReports = (input: unknown) => getReportsQuerySchema.parse(input)
export const parseGetReportOne = (input: unknown) => getReportOneQuerySchema.parse(input)
export const parseCreateReport = (input: unknown) => createReportBodySchema.parse(input)
export const parseRemoveReport = (input: unknown) => removeReportBodySchema.parse(input)
