import { z } from 'zod'
import { paginationQuerySchema, paginatedMetaSchema } from '../common/pagination.js'

export const goalKindSchema = z.enum(['checkpoint', 'monthly'])
export type GoalKind = z.infer<typeof goalKindSchema>

export const goalMetricSchema = z.enum([
  'gsc_clicks',
  'ga_sessions',
  'links_live',
  'links_purchase',
  'texts_publish',
  'page_clicks',
  'page_position',
  'page_sessions',
])
export type GoalMetric = z.infer<typeof goalMetricSchema>

export const goalScopeTypeSchema = z.enum(['project', 'site_page'])
export type GoalScopeType = z.infer<typeof goalScopeTypeSchema>

export const goalProgressStatusSchema = z.enum(['active', 'achieved', 'at_risk', 'missed'])
export type GoalProgressStatus = z.infer<typeof goalProgressStatusSchema>

export const goalDTOSchema = z.object({
  id: z.string().uuid(),
  projectId: z.string().uuid(),
  createdBy: z.string().uuid().nullable(),
  kind: goalKindSchema,
  metric: goalMetricSchema,
  scopeType: goalScopeTypeSchema,
  scopeId: z.string().uuid().nullable(),
  targetValue: z.number(),
  baselineValue: z.number().nullable(),
  periodStart: z.string().datetime().nullable(),
  periodEnd: z.string().datetime().nullable(),
  title: z.string().nullable(),
  achievedAt: z.string().datetime().nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
})

export type GoalDTO = z.infer<typeof goalDTOSchema>

export const goalProgressItemSchema = goalDTOSchema.extend({
  current: z.number(),
  ratio: z.number(),
  status: goalProgressStatusSchema,
  daysLeft: z.number().int().nullable(),
  /** Present when scopeType=site_page */
  pagePath: z.string().nullable().optional(),
  pageUrl: z.string().nullable().optional(),
})

export type GoalProgressItem = z.infer<typeof goalProgressItemSchema>

export const getGoalsQuerySchema = paginationQuerySchema.extend({
  projectId: z.string().uuid().optional(),
  sitePageId: z.string().uuid().optional(),
  kind: goalKindSchema.optional(),
  scopeType: goalScopeTypeSchema.optional(),
})

export type GetGoalsQuery = z.input<typeof getGoalsQuerySchema>
export type GetGoalsPayload = z.output<typeof getGoalsQuerySchema>

export const getGoalsResponseSchema = z.object({
  items: z.array(goalDTOSchema),
  meta: paginatedMetaSchema,
})

export type GetGoalsResponse = z.infer<typeof getGoalsResponseSchema>

export const getGoalsProgressQuerySchema = z.object({
  projectId: z.string().uuid(),
  sitePageId: z.string().uuid().optional(),
  kind: goalKindSchema.optional(),
  /** Default `project`. Use `site_page` for all page targets in the project. */
  scopeType: goalScopeTypeSchema.optional(),
})

export type GetGoalsProgressQuery = z.input<typeof getGoalsProgressQuerySchema>
export type GetGoalsProgressPayload = z.output<typeof getGoalsProgressQuerySchema>

export const getGoalsProgressResponseSchema = z.object({
  items: z.array(goalProgressItemSchema),
})

export type GetGoalsProgressResponse = z.infer<typeof getGoalsProgressResponseSchema>

const pageMetrics = new Set<GoalMetric>(['page_clicks', 'page_position', 'page_sessions'])
const monthlyMetrics = new Set<GoalMetric>(['links_purchase', 'texts_publish'])

export const createGoalBodySchema = z
  .object({
    projectId: z.string().uuid({ message: 'Выберите проект' }),
    kind: goalKindSchema,
    metric: goalMetricSchema,
    scopeType: goalScopeTypeSchema.default('project'),
    scopeId: z.string().uuid().nullable().optional(),
    targetValue: z.number().positive({ message: 'Укажите целевое значение' }),
    baselineValue: z.number().nullable().optional(),
    periodStart: z.string().datetime().nullable().optional(),
    periodEnd: z.string().datetime().nullable().optional(),
    title: z.string().max(200).nullable().optional(),
  })
  .superRefine((val, ctx) => {
    if (val.scopeType === 'site_page') {
      if (!val.scopeId) {
        ctx.addIssue({ code: 'custom', message: 'Укажите страницу', path: ['scopeId'] })
      }
      if (!pageMetrics.has(val.metric)) {
        ctx.addIssue({
          code: 'custom',
          message: 'Для страницы доступны page_clicks / page_position / page_sessions',
          path: ['metric'],
        })
      }
    }
    if (val.scopeType === 'project' && pageMetrics.has(val.metric)) {
      ctx.addIssue({
        code: 'custom',
        message: 'Метрики страницы требуют scopeType=site_page',
        path: ['metric'],
      })
    }
    if (val.kind === 'monthly' && !monthlyMetrics.has(val.metric) && !['gsc_clicks', 'ga_sessions', 'links_live'].includes(val.metric)) {
      // monthly mainly for purchase/publish; allow others with explicit period
    }
    if (val.kind === 'checkpoint' && monthlyMetrics.has(val.metric)) {
      ctx.addIssue({
        code: 'custom',
        message: 'links_purchase / texts_publish лучше как monthly',
        path: ['kind'],
      })
    }
  })

export type CreateGoalQuery = z.input<typeof createGoalBodySchema>
export type CreateGoalPayload = z.output<typeof createGoalBodySchema>

export const editGoalBodySchema = z.object({
  id: z.string().uuid(),
  targetValue: z.number().positive({ message: 'Укажите целевое значение' }).optional(),
  baselineValue: z.number().nullable().optional(),
  periodStart: z.string().datetime().nullable().optional(),
  periodEnd: z.string().datetime().nullable().optional(),
  title: z.string().max(200).nullable().optional(),
})

export type EditGoalQuery = z.input<typeof editGoalBodySchema>
export type EditGoalPayload = z.output<typeof editGoalBodySchema>

export const removeGoalBodySchema = z.object({
  ids: z.array(z.string().uuid()).min(1),
})

export type RemoveGoalPayload = z.output<typeof removeGoalBodySchema>

export const parseGetGoals = (input: unknown) => getGoalsQuerySchema.parse(input)
export const parseGetGoalsProgress = (input: unknown) => getGoalsProgressQuerySchema.parse(input)
export const parseCreateGoal = (input: unknown) => createGoalBodySchema.parse(input)
export const parseEditGoal = (input: unknown) => editGoalBodySchema.parse(input)
export const parseRemoveGoal = (input: unknown) => removeGoalBodySchema.parse(input)
