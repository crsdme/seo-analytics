import { z } from 'zod'
import { PERMISSIONS, type Permission } from '../common/permissions.js'

export type AuthPermission = Permission | 'other.admin'

export const authPermissionSchema = z.union([
  z.enum(PERMISSIONS),
  z.literal('other.admin'),
])

export const authUserSchema = z.object({
  id: z.string().uuid(),
  login: z.string().min(1),
  name: z.string().min(1),
  permissions: z.array(authPermissionSchema),
})

export type AuthUserDTO = z.infer<typeof authUserSchema>

export const loginBodySchema = z.object({
  login: z.string().min(1, { message: 'Укажите логин' }).max(64, { message: 'Логин слишком длинный' }),
  password: z.string().min(1, { message: 'Укажите пароль' }),
})

export type LoginQuery = z.input<typeof loginBodySchema>
export type LoginPayload = z.output<typeof loginBodySchema>

export const parseLogin = (input: unknown) => loginBodySchema.parse(input)

/** Token-mode auth for clients without cookies (browser extension). */
export const refreshTokenBodySchema = z.object({
  refreshToken: z.string().min(1),
})

export type RefreshTokenQuery = z.input<typeof refreshTokenBodySchema>
export type RefreshTokenPayload = z.output<typeof refreshTokenBodySchema>

export type AuthTokenResponse = {
  user: AuthUserDTO
  accessToken: string
  refreshToken: string
}
