import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import {
  type AuthTokenResponse,
  type AuthUserDTO,
  type LoginPayload,
  successResponse,
} from '@seo/shared'
import { env } from '../config/env.js'
import { mapUserToAuthDTO } from '../mappers/user.mapper.js'
import * as userRepo from '../repositories/user.repository.js'
import { UnauthorizedError } from '../utils/errors.js'

function signAccess(user: AuthUserDTO): string {
  return jwt.sign({ ...user, typ: 'access' }, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_EXPIRES,
  } as jwt.SignOptions)
}

function signRefresh(userId: string): string {
  return jwt.sign({ sub: userId, typ: 'refresh' }, env.JWT_REFRESH_SECRET, {
    expiresIn: env.JWT_REFRESH_EXPIRES,
  } as jwt.SignOptions)
}

export async function login(payload: LoginPayload) {
  const user = await userRepo.findUserByLogin(payload.login)
  if (!user || !user.active || user.roleActive === false) {
    throw new UnauthorizedError('Invalid credentials')
  }

  const ok = await bcrypt.compare(payload.password, user.passwordHash)
  if (!ok) throw new UnauthorizedError('Invalid credentials')

  const dto = mapUserToAuthDTO(user)
  return {
    response: successResponse({ user: dto }, 'Logged in'),
    accessToken: signAccess(dto),
    refreshToken: signRefresh(dto.id),
    user: dto,
  }
}

export async function me(userId: string) {
  const user = await userRepo.findUserById(userId)
  if (!user || !user.active || user.roleActive === false) {
    throw new UnauthorizedError()
  }
  return successResponse({ user: mapUserToAuthDTO(user) })
}

export async function refresh(refreshToken: string | undefined) {
  if (!refreshToken) throw new UnauthorizedError()

  let userId: string
  try {
    const payload = jwt.verify(refreshToken, env.JWT_REFRESH_SECRET) as {
      sub?: string
      typ?: string
    }
    if (payload.typ !== 'refresh' || !payload.sub) throw new UnauthorizedError()
    userId = payload.sub
  }
  catch {
    throw new UnauthorizedError()
  }

  const user = await userRepo.findUserById(userId)
  if (!user || !user.active || user.roleActive === false) {
    throw new UnauthorizedError()
  }

  const dto = mapUserToAuthDTO(user)
  return {
    response: successResponse({ user: dto }, 'Refreshed'),
    accessToken: signAccess(dto),
    refreshToken: signRefresh(dto.id),
    user: dto,
  }
}

/** Token-mode envelope for clients that can't use httpOnly cookies. */
export function toTokenResponse(result: { accessToken: string, refreshToken: string, user: AuthUserDTO }) {
  return successResponse<AuthTokenResponse>({
    user: result.user,
    accessToken: result.accessToken,
    refreshToken: result.refreshToken,
  }, 'Logged in')
}

/** Parse JWT-style duration (`15m`, `7d`) into cookie maxAge ms. */
export function expiresToMs(value: string, fallbackMs: number): number {
  const match = /^(\d+)\s*([smhd])$/i.exec(value.trim())
  if (!match) return fallbackMs
  const amount = Number(match[1])
  const unit = match[2]!.toLowerCase()
  if (unit === 's') return amount * 1000
  if (unit === 'm') return amount * 60 * 1000
  if (unit === 'h') return amount * 60 * 60 * 1000
  if (unit === 'd') return amount * 24 * 60 * 60 * 1000
  return fallbackMs
}

export const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: env.COOKIE_SECURE,
  path: '/',
}

export const accessCookieMaxAge = expiresToMs(env.JWT_ACCESS_EXPIRES, 15 * 60 * 1000)
export const refreshCookieMaxAge = expiresToMs(env.JWT_REFRESH_EXPIRES, 7 * 24 * 60 * 60 * 1000)
