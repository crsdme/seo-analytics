import { z } from 'zod'
import { paginatedMetaSchema, paginationQuerySchema } from '../common/pagination.js'

export const GSC_ROLLING_PERIODS = ['7d', '28d', '3m', '12m'] as const
export const gscRollingPeriodSchema = z.enum(GSC_ROLLING_PERIODS)
export type GscRollingPeriod = z.infer<typeof gscRollingPeriodSchema>

const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/

export const gscMonthPeriodSchema = z.string().regex(MONTH_RE)
export type GscMonthPeriod = z.infer<typeof gscMonthPeriodSchema>

export const gscPeriodSchema = z.union([gscRollingPeriodSchema, gscMonthPeriodSchema])
export type GscPeriod = z.infer<typeof gscPeriodSchema>

export function isGscMonthPeriod(period: string): period is GscMonthPeriod {
  return MONTH_RE.test(period)
}

export function isGscPeriod(value: string): value is GscPeriod {
  return (GSC_ROLLING_PERIODS as readonly string[]).includes(value) || isGscMonthPeriod(value)
}

function toDateKey(d: Date) {
  return d.toISOString().slice(0, 10)
}

function gscLagEndDate() {
  const end = new Date()
  end.setUTCDate(end.getUTCDate() - 2)
  return end
}

/** Inclusive UTC date range for overview / sync page breakdown. */
export function rangeForGscPeriod(period: GscPeriod): { startDate: string; endDate: string } {
  const lagEnd = gscLagEndDate()

  if (isGscMonthPeriod(period)) {
    const [year, month] = period.split('-').map(Number)
    const start = new Date(Date.UTC(year, month - 1, 1))
    const monthEnd = new Date(Date.UTC(year, month, 0))
    const end = monthEnd.getTime() > lagEnd.getTime() ? lagEnd : monthEnd
    if (end.getTime() < start.getTime()) {
      return { startDate: toDateKey(start), endDate: toDateKey(start) }
    }
    return { startDate: toDateKey(start), endDate: toDateKey(end) }
  }

  const end = lagEnd
  const start = new Date(end)
  if (period === '7d') start.setUTCDate(start.getUTCDate() - 6)
  else if (period === '28d') start.setUTCDate(start.getUTCDate() - 27)
  else if (period === '3m') start.setUTCMonth(start.getUTCMonth() - 3)
  else start.setUTCFullYear(start.getUTCFullYear() - 1)
  return { startDate: toDateKey(start), endDate: toDateKey(end) }
}

export function shiftGscMonth(period: GscMonthPeriod, deltaMonths: number): GscMonthPeriod {
  const [year, month] = period.split('-').map(Number)
  const d = new Date(Date.UTC(year, month - 1 + deltaMonths, 1))
  const next = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
  return next as GscMonthPeriod
}

/** Recent calendar months ending at the GSC lag month (newest first). */
export function listRecentGscMonths(count = 16): GscMonthPeriod[] {
  const lag = gscLagEndDate()
  const months: GscMonthPeriod[] = []
  for (let i = 0; i < count; i += 1) {
    const d = new Date(Date.UTC(lag.getUTCFullYear(), lag.getUTCMonth() - i, 1))
    months.push(
      `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}` as GscMonthPeriod,
    )
  }
  return months
}

export const gscPageSortFields = ['clicks', 'impressions', 'ctr', 'position'] as const
export type GscPageSortField = (typeof gscPageSortFields)[number]

export const getGscOverviewQuerySchema = paginationQuerySchema.extend({
  projectId: z.string().uuid(),
  period: gscPeriodSchema.default('28d'),
  comparePeriod: gscPeriodSchema.optional(),
  search: z.string().trim().max(500).optional(),
})

export type GetGscOverviewPayload = z.output<typeof getGscOverviewQuerySchema>
export type GetGscOverviewQuery = z.input<typeof getGscOverviewQuerySchema>

export const gscOverviewSummarySchema = z.object({
  clicks: z.number(),
  impressions: z.number(),
  ctr: z.number(),
  position: z.number(),
})

export type GscOverviewSummary = z.infer<typeof gscOverviewSummarySchema>

export const gscOverviewSeriesPointSchema = z.object({
  date: z.string(),
  clicks: z.number(),
  impressions: z.number(),
  ctr: z.number(),
  position: z.number(),
})

export const gscOverviewPageSchema = z.object({
  pageUrl: z.string(),
  linkId: z.string().uuid().nullable(),
  clicks: z.number(),
  impressions: z.number(),
  ctr: z.number(),
  position: z.number(),
})

export const gscSyncJobStatusSchema = z.enum([
  'idle',
  'waiting',
  'active',
  'completed',
  'failed',
])
export type GscSyncJobStatus = z.infer<typeof gscSyncJobStatusSchema>

export const gscOverviewResponseSchema = z.object({
  projectId: z.string().uuid(),
  period: gscPeriodSchema,
  periodStart: z.string(),
  periodEnd: z.string(),
  hasProperty: z.boolean(),
  syncedAt: z.string().datetime().nullable(),
  pagesSyncedAt: z.string().datetime().nullable(),
  hasPagesForPeriod: z.boolean(),
  syncStatus: gscSyncJobStatusSchema,
  summary: gscOverviewSummarySchema,
  previousSummary: gscOverviewSummarySchema.nullable(),
  comparePeriod: gscPeriodSchema.nullable(),
  comparePeriodStart: z.string().nullable(),
  comparePeriodEnd: z.string().nullable(),
  compareSummary: gscOverviewSummarySchema.nullable(),
  series: z.array(gscOverviewSeriesPointSchema),
  topPages: z.array(gscOverviewPageSchema),
  pages: z.array(gscOverviewPageSchema),
  pagesMeta: paginatedMetaSchema,
})

export type GscOverviewResponse = z.infer<typeof gscOverviewResponseSchema>

export const syncGscBodySchema = z.object({
  projectId: z.string().uuid({ message: 'Выберите проект' }),
  period: gscPeriodSchema.default('28d'),
})

export type SyncGscPayload = z.output<typeof syncGscBodySchema>

export const syncGscResponseSchema = z.object({
  enqueued: z.boolean(),
  projectId: z.string().uuid(),
  period: gscPeriodSchema,
})

export type SyncGscResponse = z.infer<typeof syncGscResponseSchema>

export const getGscSyncStatusQuerySchema = z.object({
  projectId: z.string().uuid(),
  period: gscPeriodSchema.default('28d'),
})

export type GetGscSyncStatusPayload = z.output<typeof getGscSyncStatusQuerySchema>

export const gscSyncStatusResponseSchema = z.object({
  projectId: z.string().uuid(),
  period: gscPeriodSchema,
  status: gscSyncJobStatusSchema,
  finishedAt: z.string().datetime().nullable(),
  error: z.string().nullable(),
})

export type GscSyncStatusResponse = z.infer<typeof gscSyncStatusResponseSchema>

export const parseGetGscOverview = (input: unknown) => getGscOverviewQuerySchema.parse(input)
export const parseSyncGsc = (input: unknown) => syncGscBodySchema.parse(input)
export const parseGetGscSyncStatus = (input: unknown) => getGscSyncStatusQuerySchema.parse(input)
