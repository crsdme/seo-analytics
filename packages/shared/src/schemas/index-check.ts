import { z } from 'zod'

export const indexCheckJobStatusSchema = z.enum(['pending', 'running', 'paused', 'done'])
export type IndexCheckJobStatus = z.infer<typeof indexCheckJobStatusSchema>

export const indexCheckItemStatusSchema = z.enum(['pending', 'running', 'done', 'error'])
export type IndexCheckItemStatus = z.infer<typeof indexCheckItemStatusSchema>

export const indexCheckVerdictSchema = z.enum(['found', 'not_found', 'error', 'blocked'])
export type IndexCheckVerdict = z.infer<typeof indexCheckVerdictSchema>

export const indexCheckItemDTOSchema = z.object({
  id: z.string().uuid(),
  url: z.string().url(),
  position: z.number().int(),
  status: indexCheckItemStatusSchema,
  verdict: indexCheckVerdictSchema.nullable(),
  httpStatus: z.number().int().nullable(),
  errorMessage: z.string().nullable(),
  durationMs: z.number().int().nullable(),
  provider: z.string().nullable(),
})
export type IndexCheckItemDTO = z.infer<typeof indexCheckItemDTOSchema>

export const indexCheckJobDTOSchema = z.object({
  id: z.string().uuid(),
  status: indexCheckJobStatusSchema,
  provider: z.string(),
  totalCount: z.number().int(),
  doneCount: z.number().int(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  items: z.array(indexCheckItemDTOSchema),
})
export type IndexCheckJobDTO = z.infer<typeof indexCheckJobDTOSchema>

export const createIndexCheckBodySchema = z.object({
  urls: z
    .array(z.string().url({ message: 'Некорректный URL' }))
    .min(1, { message: 'Вставьте хотя бы одну ссылку' })
    .max(1000, { message: 'Не больше 1000 ссылок за раз' }),
})
export type CreateIndexCheckQuery = z.input<typeof createIndexCheckBodySchema>
export type CreateIndexCheckPayload = z.output<typeof createIndexCheckBodySchema>

export const getIndexCheckQuerySchema = z.object({
  id: z.string().uuid({ message: 'Укажите задачу' }),
})
export type GetIndexCheckQuery = z.input<typeof getIndexCheckQuerySchema>
export type GetIndexCheckPayload = z.output<typeof getIndexCheckQuerySchema>

export const pauseIndexCheckBodySchema = z.object({
  id: z.string().uuid({ message: 'Укажите задачу' }),
})
export type PauseIndexCheckPayload = z.output<typeof pauseIndexCheckBodySchema>

export const resumeIndexCheckBodySchema = z.object({
  id: z.string().uuid({ message: 'Укажите задачу' }),
})
export type ResumeIndexCheckPayload = z.output<typeof resumeIndexCheckBodySchema>

export const parseCreateIndexCheck = (input: unknown) => createIndexCheckBodySchema.parse(input)
export const parseGetIndexCheck = (input: unknown) => getIndexCheckQuerySchema.parse(input)
export const parsePauseIndexCheck = (input: unknown) => pauseIndexCheckBodySchema.parse(input)
export const parseResumeIndexCheck = (input: unknown) => resumeIndexCheckBodySchema.parse(input)
