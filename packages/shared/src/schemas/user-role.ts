import { z } from 'zod'
import { paginationQuerySchema, paginatedMetaSchema } from '../common/pagination.js'
import { authPermissionSchema } from './auth.js'

export const userRoleDTOSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1),
  permissions: z.array(authPermissionSchema),
  active: z.boolean(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
})

export type UserRoleDTO = z.infer<typeof userRoleDTOSchema>

export const getUserRolesQuerySchema = paginationQuerySchema.extend({
  search: z.string().optional(),
})

export type GetUserRolesQuery = z.input<typeof getUserRolesQuerySchema>
export type GetUserRolesPayload = z.output<typeof getUserRolesQuerySchema>

export const getUserRolesResponseSchema = z.object({
  items: z.array(userRoleDTOSchema),
  meta: paginatedMetaSchema,
})

export type GetUserRolesResponse = z.infer<typeof getUserRolesResponseSchema>

export const createUserRoleBodySchema = z.object({
  name: z.string().min(1, { message: 'Укажите название' }).max(200),
  permissions: z.array(authPermissionSchema).min(1, { message: 'Выберите права' }),
  active: z.boolean().default(true),
})

export type CreateUserRolePayload = z.output<typeof createUserRoleBodySchema>

export const editUserRoleBodySchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).max(200).optional(),
  permissions: z.array(authPermissionSchema).min(1).optional(),
  active: z.boolean().optional(),
})

export type EditUserRolePayload = z.output<typeof editUserRoleBodySchema>

export const removeUserRoleBodySchema = z.object({
  ids: z.array(z.string().uuid()).min(1),
})

export type RemoveUserRolePayload = z.output<typeof removeUserRoleBodySchema>

export const parseGetUserRoles = (input: unknown) => getUserRolesQuerySchema.parse(input)
export const parseCreateUserRole = (input: unknown) => createUserRoleBodySchema.parse(input)
export const parseEditUserRole = (input: unknown) => editUserRoleBodySchema.parse(input)
export const parseRemoveUserRole = (input: unknown) => removeUserRoleBodySchema.parse(input)
