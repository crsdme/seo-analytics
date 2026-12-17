import type { Response } from 'express'
import type { LoginPayload, RefreshTokenPayload } from '@seo/shared'
import { successResponse } from '@seo/shared'
import type { AuthedRequest } from '../middleware/auth.middleware.js'
import * as authService from '../services/auth.service.js'

function setAuthCookies(res: Response, accessToken: string, refreshToken: string) {
  res.cookie('access_token', accessToken, {
    ...authService.cookieOptions,
    maxAge: authService.accessCookieMaxAge,
  })
  res.cookie('refresh_token', refreshToken, {
    ...authService.cookieOptions,
    maxAge: authService.refreshCookieMaxAge,
  })
}

export async function login(req: AuthedRequest, res: Response) {
  const payload = req.validated as LoginPayload
  const result = await authService.login(payload)
  setAuthCookies(res, result.accessToken, result.refreshToken)
  res.json(result.response)
}

export async function refresh(req: AuthedRequest, res: Response) {
  const refreshToken = req.cookies?.refresh_token as string | undefined
  const result = await authService.refresh(refreshToken)
  setAuthCookies(res, result.accessToken, result.refreshToken)
  res.json(result.response)
}

export async function tokenLogin(req: AuthedRequest, res: Response) {
  const payload = req.validated as LoginPayload
  const result = await authService.login(payload)
  res.json(authService.toTokenResponse(result))
}

export async function tokenRefresh(req: AuthedRequest, res: Response) {
  const payload = req.validated as RefreshTokenPayload
  const result = await authService.refresh(payload.refreshToken)
  res.json(authService.toTokenResponse(result))
}

export async function logout(_req: AuthedRequest, res: Response) {
  res.clearCookie('access_token', authService.cookieOptions)
  res.clearCookie('refresh_token', authService.cookieOptions)
  res.json(successResponse(null, 'Logged out'))
}

export async function me(req: AuthedRequest, res: Response) {
  const result = await authService.me(req.user!.id)
  res.json(result)
}
