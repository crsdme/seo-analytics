import { z } from 'zod'
import { paginationQuerySchema, paginatedMetaSchema } from '../common/pagination.js'

export const languageDTOSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1),
  code: z.string().min(1).max(16),
  priority: z.number().int(),
  main: z.boolean(),
  active: z.boolean(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
})

export type LanguageDTO = z.infer<typeof languageDTOSchema>

export const getLanguagesQuerySchema = paginationQuerySchema.extend({
  search: z.string().optional(),
})

export type GetLanguagesQuery = z.input<typeof getLanguagesQuerySchema>
export type GetLanguagesPayload = z.output<typeof getLanguagesQuerySchema>

export const getLanguagesResponseSchema = z.object({
  items: z.array(languageDTOSchema),
  meta: paginatedMetaSchema,
})

export type GetLanguagesResponse = z.infer<typeof getLanguagesResponseSchema>

export const createLanguageBodySchema = z.object({
  name: z.string().min(1, { message: 'Укажите название' }).max(200),
  code: z.string().min(1, { message: 'Укажите код' }).max(16).transform(v => v.trim().toLowerCase()),
  priority: z.number().int().default(0),
  main: z.boolean().default(false),
  active: z.boolean().default(true),
})

export type CreateLanguagePayload = z.output<typeof createLanguageBodySchema>

export const editLanguageBodySchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).max(200).optional(),
  code: z.string().min(1).max(16).transform(v => v.trim().toLowerCase()).optional(),
  priority: z.number().int().optional(),
  main: z.boolean().optional(),
  active: z.boolean().optional(),
})

export type EditLanguagePayload = z.output<typeof editLanguageBodySchema>

export const removeLanguageBodySchema = z.object({
  ids: z.array(z.string().uuid()).min(1),
})

export type RemoveLanguagePayload = z.output<typeof removeLanguageBodySchema>

export const parseGetLanguages = (input: unknown) => getLanguagesQuerySchema.parse(input)
export const parseCreateLanguage = (input: unknown) => createLanguageBodySchema.parse(input)
export const parseEditLanguage = (input: unknown) => editLanguageBodySchema.parse(input)
export const parseRemoveLanguage = (input: unknown) => removeLanguageBodySchema.parse(input)
