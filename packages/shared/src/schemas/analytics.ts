import { z } from 'zod'
import { paginatedMetaSchema, paginationQuerySchema } from '../common/pagination.js'
import {
  GSC_ROLLING_PERIODS,
  gscMonthPeriodSchema,
  gscPeriodSchema,
  gscRollingPeriodSchema,
  gscSyncJobStatusSchema,
  isGscMonthPeriod,
  isGscPeriod,
  listRecentGscMonths,
  rangeForGscPeriod,
  shiftGscMonth,
  type GscMonthPeriod,
  type GscPeriod,
  type GscRollingPeriod,
  type GscSyncJobStatus,
} from './gsc.js'

/** GA4 reuses the same rolling + calendar-month period model as Mini GSC. */
export const GA_ROLLING_PERIODS = GSC_ROLLING_PERIODS
export const gaRollingPeriodSchema = gscRollingPeriodSchema
export const gaMonthPeriodSchema = gscMonthPeriodSchema
export const gaPeriodSchema = gscPeriodSchema
export type GaRollingPeriod = GscRollingPeriod
export type GaMonthPeriod = GscMonthPeriod
export type GaPeriod = GscPeriod

export const isGaMonthPeriod = isGscMonthPeriod
export const isGaPeriod = isGscPeriod
export const rangeForGaPeriod = rangeForGscPeriod
export const shiftGaMonth = shiftGscMonth
export const listRecentGaMonths = listRecentGscMonths

export const gaSyncJobStatusSchema = gscSyncJobStatusSchema
export type GaSyncJobStatus = GscSyncJobStatus

export const gaPageSortFields = [
  'sessions',
  'totalUsers',
  'engagedSessions',
  'engagementRate',
] as const
export type GaPageSortField = (typeof gaPageSortFields)[number]

export const getGaOverviewQuerySchema = paginationQuerySchema.extend({
  projectId: z.string().uuid(),
  period: gaPeriodSchema.default('28d'),
  comparePeriod: gaPeriodSchema.optional(),
  search: z.string().trim().max(500).optional(),
})

export type GetGaOverviewPayload = z.output<typeof getGaOverviewQuerySchema>
export type GetGaOverviewQuery = z.input<typeof getGaOverviewQuerySchema>

export const gaOverviewSummarySchema = z.object({
  sessions: z.number(),
  totalUsers: z.number(),
  engagedSessions: z.number(),
  engagementRate: z.number(),
})

export type GaOverviewSummary = z.infer<typeof gaOverviewSummarySchema>

export const gaOverviewSeriesPointSchema = z.object({
  date: z.string(),
  sessions: z.number(),
  totalUsers: z.number(),
  engagedSessions: z.number(),
  engagementRate: z.number(),
})

export const gaOverviewPageSchema = z.object({
  pagePath: z.string(),
  sessions: z.number(),
  totalUsers: z.number(),
  engagedSessions: z.number(),
  engagementRate: z.number(),
})

export const gaOverviewResponseSchema = z.object({
  projectId: z.string().uuid(),
  period: gaPeriodSchema,
  periodStart: z.string(),
  periodEnd: z.string(),
  hasProperty: z.boolean(),
  syncedAt: z.string().datetime().nullable(),
  pagesSyncedAt: z.string().datetime().nullable(),
  hasPagesForPeriod: z.boolean(),
  syncStatus: gaSyncJobStatusSchema,
  summary: gaOverviewSummarySchema,
  previousSummary: gaOverviewSummarySchema.nullable(),
  comparePeriod: gaPeriodSchema.nullable(),
  comparePeriodStart: z.string().nullable(),
  comparePeriodEnd: z.string().nullable(),
  compareSummary: gaOverviewSummarySchema.nullable(),
  series: z.array(gaOverviewSeriesPointSchema),
  topPages: z.array(gaOverviewPageSchema),
  pages: z.array(gaOverviewPageSchema),
  pagesMeta: paginatedMetaSchema,
})

export type GaOverviewResponse = z.infer<typeof gaOverviewResponseSchema>

export const syncGaBodySchema = z.object({
  projectId: z.string().uuid({ message: 'Выберите проект' }),
  period: gaPeriodSchema.default('28d'),
})

export type SyncGaPayload = z.output<typeof syncGaBodySchema>

export const syncGaResponseSchema = z.object({
  enqueued: z.boolean(),
  projectId: z.string().uuid(),
  period: gaPeriodSchema,
})

export type SyncGaResponse = z.infer<typeof syncGaResponseSchema>

export const getGaSyncStatusQuerySchema = z.object({
  projectId: z.string().uuid(),
  period: gaPeriodSchema.default('28d'),
})

export type GetGaSyncStatusPayload = z.output<typeof getGaSyncStatusQuerySchema>

export const gaSyncStatusResponseSchema = z.object({
  projectId: z.string().uuid(),
  period: gaPeriodSchema,
  status: gaSyncJobStatusSchema,
  finishedAt: z.string().datetime().nullable(),
  error: z.string().nullable(),
})

export type GaSyncStatusResponse = z.infer<typeof gaSyncStatusResponseSchema>

export const parseGetGaOverview = (input: unknown) => getGaOverviewQuerySchema.parse(input)
export const parseSyncGa = (input: unknown) => syncGaBodySchema.parse(input)
export const parseGetGaSyncStatus = (input: unknown) => getGaSyncStatusQuerySchema.parse(input)
