import { z } from 'zod'
import { paginationQuerySchema, paginatedMetaSchema } from '../common/pagination.js'
import { categoryColorSchema } from './link-category.js'

export const pageGroupDTOSchema = z.object({
  id: z.string().uuid(),
  projectId: z.string().uuid(),
  projectName: z.string().nullable().optional(),
  name: z.string().min(1),
  color: categoryColorSchema,
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
})

export type PageGroupDTO = z.infer<typeof pageGroupDTOSchema>

export const getPageGroupsQuerySchema = paginationQuerySchema.extend({
  projectId: z.string().uuid().optional(),
  search: z.string().optional(),
})

export type GetPageGroupsQuery = z.input<typeof getPageGroupsQuerySchema>
export type GetPageGroupsPayload = z.output<typeof getPageGroupsQuerySchema>

export const getPageGroupsResponseSchema = z.object({
  items: z.array(pageGroupDTOSchema),
  meta: paginatedMetaSchema,
})

export type GetPageGroupsResponse = z.infer<typeof getPageGroupsResponseSchema>

export const createPageGroupBodySchema = z.object({
  projectId: z.string().uuid({ message: 'Выберите проект' }),
  name: z.string().min(1, { message: 'Укажите название' }).max(200, { message: 'Название слишком длинное' }),
  color: categoryColorSchema.optional().default('#64748b'),
})

export type CreatePageGroupQuery = z.input<typeof createPageGroupBodySchema>
export type CreatePageGroupPayload = z.output<typeof createPageGroupBodySchema>

export const editPageGroupBodySchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1, { message: 'Укажите название' }).max(200, { message: 'Название слишком длинное' }),
  color: categoryColorSchema.optional(),
})

export type EditPageGroupQuery = z.input<typeof editPageGroupBodySchema>
export type EditPageGroupPayload = z.output<typeof editPageGroupBodySchema>

export const removePageGroupBodySchema = z.object({
  ids: z.array(z.string().uuid()).min(1),
})

export type RemovePageGroupPayload = z.output<typeof removePageGroupBodySchema>

export const parseGetPageGroups = (input: unknown) => getPageGroupsQuerySchema.parse(input)
export const parseCreatePageGroup = (input: unknown) => createPageGroupBodySchema.parse(input)
export const parseEditPageGroup = (input: unknown) => editPageGroupBodySchema.parse(input)
export const parseRemovePageGroup = (input: unknown) => removePageGroupBodySchema.parse(input)
