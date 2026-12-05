import { z } from 'zod'
import { paginationQuerySchema, paginatedMetaSchema } from '../common/pagination.js'

export const categoryColorSchema = z
  .string()
  .regex(/^#[0-9A-Fa-f]{6}$/, { message: 'Некорректный цвет' })

export const linkCategoryDTOSchema = z.object({
  id: z.string().uuid(),
  projectId: z.string().uuid(),
  projectName: z.string().nullable().optional(),
  name: z.string().min(1),
  color: categoryColorSchema,
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
})

export type LinkCategoryDTO = z.infer<typeof linkCategoryDTOSchema>

export const getLinkCategoriesQuerySchema = paginationQuerySchema.extend({
  projectId: z.string().uuid().optional(),
  search: z.string().optional(),
})

export type GetLinkCategoriesPayload = z.output<typeof getLinkCategoriesQuerySchema>

export const getLinkCategoriesResponseSchema = z.object({
  items: z.array(linkCategoryDTOSchema),
  meta: paginatedMetaSchema,
})

export type GetLinkCategoriesResponse = z.infer<typeof getLinkCategoriesResponseSchema>

export const createLinkCategoryBodySchema = z.object({
  projectId: z.string().uuid({ message: 'Выберите проект' }),
  name: z.string().min(1, { message: 'Укажите название' }).max(200, { message: 'Название слишком длинное' }),
  color: categoryColorSchema.optional().default('#64748b'),
})

export type CreateLinkCategoryPayload = z.output<typeof createLinkCategoryBodySchema>

export const editLinkCategoryBodySchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1, { message: 'Укажите название' }).max(200, { message: 'Название слишком длинное' }),
  color: categoryColorSchema.optional(),
})

export type EditLinkCategoryPayload = z.output<typeof editLinkCategoryBodySchema>

export const removeLinkCategoryBodySchema = z.object({
  ids: z.array(z.string().uuid()).min(1),
})

export type RemoveLinkCategoryPayload = z.output<typeof removeLinkCategoryBodySchema>

export const parseGetLinkCategories = (input: unknown) => getLinkCategoriesQuerySchema.parse(input)
export const parseCreateLinkCategory = (input: unknown) => createLinkCategoryBodySchema.parse(input)
export const parseEditLinkCategory = (input: unknown) => editLinkCategoryBodySchema.parse(input)
export const parseRemoveLinkCategory = (input: unknown) => removeLinkCategoryBodySchema.parse(input)
