import { z } from 'zod'
import { paginationQuerySchema, paginatedMetaSchema } from '../common/pagination.js'
import { categoryColorSchema } from './link-category.js'

export const keywordSegmentDTOSchema = z.object({
  id: z.string().uuid(),
  projectId: z.string().uuid(),
  projectName: z.string().nullable().optional(),
  name: z.string().min(1),
  color: categoryColorSchema,
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
})

export type KeywordSegmentDTO = z.infer<typeof keywordSegmentDTOSchema>

export const getKeywordSegmentsQuerySchema = paginationQuerySchema.extend({
  projectId: z.string().uuid().optional(),
  search: z.string().optional(),
})

export type GetKeywordSegmentsQuery = z.input<typeof getKeywordSegmentsQuerySchema>
export type GetKeywordSegmentsPayload = z.output<typeof getKeywordSegmentsQuerySchema>

export const getKeywordSegmentsResponseSchema = z.object({
  items: z.array(keywordSegmentDTOSchema),
  meta: paginatedMetaSchema,
})

export type GetKeywordSegmentsResponse = z.infer<typeof getKeywordSegmentsResponseSchema>

export const createKeywordSegmentBodySchema = z.object({
  projectId: z.string().uuid({ message: 'Выберите проект' }),
  name: z.string().min(1, { message: 'Укажите название' }).max(200, { message: 'Название слишком длинное' }),
  color: categoryColorSchema.optional().default('#64748b'),
})

export type CreateKeywordSegmentQuery = z.input<typeof createKeywordSegmentBodySchema>
export type CreateKeywordSegmentPayload = z.output<typeof createKeywordSegmentBodySchema>

export const editKeywordSegmentBodySchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1, { message: 'Укажите название' }).max(200, { message: 'Название слишком длинное' }),
  color: categoryColorSchema.optional(),
})

export type EditKeywordSegmentQuery = z.input<typeof editKeywordSegmentBodySchema>
export type EditKeywordSegmentPayload = z.output<typeof editKeywordSegmentBodySchema>

export const removeKeywordSegmentBodySchema = z.object({
  ids: z.array(z.string().uuid()).min(1),
})

export type RemoveKeywordSegmentPayload = z.output<typeof removeKeywordSegmentBodySchema>

export const parseGetKeywordSegments = (input: unknown) => getKeywordSegmentsQuerySchema.parse(input)
export const parseCreateKeywordSegment = (input: unknown) => createKeywordSegmentBodySchema.parse(input)
export const parseEditKeywordSegment = (input: unknown) => editKeywordSegmentBodySchema.parse(input)
export const parseRemoveKeywordSegment = (input: unknown) => removeKeywordSegmentBodySchema.parse(input)
