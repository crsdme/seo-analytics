import { z } from 'zod'
import { paginationQuerySchema, paginatedMetaSchema } from '../common/pagination.js'

export const userProjectRefSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1),
})

export type UserProjectRef = z.infer<typeof userProjectRefSchema>

export const userDTOSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1),
  login: z.string().min(1),
  roleId: z.string().uuid(),
  roleName: z.string().nullable().optional(),
  active: z.boolean(),
  projectIds: z.array(z.string().uuid()),
  projects: z.array(userProjectRefSchema),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
})

export type UserDTO = z.infer<typeof userDTOSchema>

export const getUsersQuerySchema = paginationQuerySchema.extend({
  search: z.string().optional(),
  roleId: z.string().uuid().optional(),
})

export type GetUsersQuery = z.input<typeof getUsersQuerySchema>
export type GetUsersPayload = z.output<typeof getUsersQuerySchema>

export const getUsersResponseSchema = z.object({
  items: z.array(userDTOSchema),
  meta: paginatedMetaSchema,
})

export type GetUsersResponse = z.infer<typeof getUsersResponseSchema>

export const createUserBodySchema = z.object({
  name: z.string().min(1, { message: 'Укажите имя' }).max(200),
  login: z.string().min(1, { message: 'Укажите логин' }).max(64).transform(v => v.toLowerCase()),
  password: z.string().min(4, { message: 'Минимум 4 символа' }).max(128),
  roleId: z.string().uuid({ message: 'Выберите роль' }),
  active: z.boolean().default(true),
  projectIds: z.array(z.string().uuid()).default([]),
})

export type CreateUserPayload = z.output<typeof createUserBodySchema>

export const editUserBodySchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).max(200).optional(),
  login: z.string().min(1).max(64).transform(v => v.toLowerCase()).optional(),
  password: z.string().min(4).max(128).optional(),
  roleId: z.string().uuid().optional(),
  active: z.boolean().optional(),
  projectIds: z.array(z.string().uuid()).optional(),
})

export type EditUserPayload = z.output<typeof editUserBodySchema>

export const removeUserBodySchema = z.object({
  ids: z.array(z.string().uuid()).min(1),
})

export type RemoveUserPayload = z.output<typeof removeUserBodySchema>

export const parseGetUsers = (input: unknown) => getUsersQuerySchema.parse(input)
export const parseCreateUser = (input: unknown) => createUserBodySchema.parse(input)
export const parseEditUser = (input: unknown) => editUserBodySchema.parse(input)
export const parseRemoveUser = (input: unknown) => removeUserBodySchema.parse(input)
