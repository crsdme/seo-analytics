import type { NextFunction, Request, Response } from 'express'
import jwt from 'jsonwebtoken'
import type { AuthUserDTO, Permission } from '@seo/shared'
import { hasPermission } from '@seo/shared'
import { env } from '../config/env.js'
import { ForbiddenError, UnauthorizedError } from '../utils/errors.js'

export type AuthedRequest = Request & {
  user?: AuthUserDTO
  validated?: unknown
}

type AccessTokenPayload = AuthUserDTO & { typ: 'access' }

function extractAccessToken(req: Request): string | undefined {
  const authHeader = req.headers.authorization
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim()
    if (bearer) return bearer
  }
  return req.cookies?.access_token as string | undefined
}

export function requireAuth(req: AuthedRequest, _res: Response, next: NextFunction) {
  try {
    const token = extractAccessToken(req)
    if (!token) throw new UnauthorizedError()
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessTokenPayload
    if (payload.typ !== 'access') throw new UnauthorizedError()
    req.user = {
      id: payload.id,
      login: payload.login,
      name: payload.name,
      permissions: payload.permissions,
    }
    next()
  }
  catch {
    next(new UnauthorizedError())
  }
}

export function checkPermissions(permission: Permission) {
  return (req: AuthedRequest, _res: Response, next: NextFunction) => {
    if (!req.user) {
      next(new UnauthorizedError())
      return
    }
    if (!hasPermission(req.user.permissions, permission)) {
      next(new ForbiddenError())
      return
    }
    next()
  }
}
