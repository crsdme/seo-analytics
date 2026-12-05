import { z } from 'zod'

export const linkDiscoverJobStatusSchema = z.enum(['pending', 'running', 'done'])
export type LinkDiscoverJobStatus = z.infer<typeof linkDiscoverJobStatusSchema>

export const linkDiscoverItemStatusSchema = z.enum(['pending', 'running', 'done', 'error'])
export type LinkDiscoverItemStatus = z.infer<typeof linkDiscoverItemStatusSchema>

export const linkDiscoverMatchKindSchema = z.enum(['link', 'swapped', 'mention'])
export type LinkDiscoverMatchKind = z.infer<typeof linkDiscoverMatchKindSchema>

export const linkDiscoverMatchSchema = z.object({
  projectId: z.string().uuid(),
  projectName: z.string(),
  projectDomain: z.string(),
  matchKind: linkDiscoverMatchKindSchema,
  foundHref: z.string().nullable(),
  suggestedTargetUrl: z.string(),
  expectedAnchor: z.string().nullable(),
})
export type LinkDiscoverMatch = z.infer<typeof linkDiscoverMatchSchema>

export const linkDiscoverItemDTOSchema = z.object({
  id: z.string().uuid(),
  sourceUrl: z.string().url(),
  status: linkDiscoverItemStatusSchema,
  httpStatus: z.number().int().nullable(),
  errorMessage: z.string().nullable(),
  durationMs: z.number().int().nullable(),
  matches: z.array(linkDiscoverMatchSchema),
})
export type LinkDiscoverItemDTO = z.infer<typeof linkDiscoverItemDTOSchema>

export const linkDiscoverJobDTOSchema = z.object({
  id: z.string().uuid(),
  status: linkDiscoverJobStatusSchema,
  totalCount: z.number().int(),
  doneCount: z.number().int(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  items: z.array(linkDiscoverItemDTOSchema),
})
export type LinkDiscoverJobDTO = z.infer<typeof linkDiscoverJobDTOSchema>

export const createLinkDiscoverBodySchema = z.object({
  urls: z
    .array(z.string().url({ message: 'Некорректный URL' }))
    .min(1, { message: 'Вставьте хотя бы одну ссылку' })
    .max(100, { message: 'Не больше 100 ссылок за раз' }),
})
export type CreateLinkDiscoverQuery = z.input<typeof createLinkDiscoverBodySchema>
export type CreateLinkDiscoverPayload = z.output<typeof createLinkDiscoverBodySchema>

export const getLinkDiscoverQuerySchema = z.object({
  id: z.string().uuid({ message: 'Укажите задачу' }),
})
export type GetLinkDiscoverQuery = z.input<typeof getLinkDiscoverQuerySchema>
export type GetLinkDiscoverPayload = z.output<typeof getLinkDiscoverQuerySchema>
