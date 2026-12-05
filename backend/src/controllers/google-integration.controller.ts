import type { Request, Response } from 'express'
import type { DisconnectGooglePayload, GooglePickerSessionPayload } from '@seo/shared'
import type { AuthedRequest } from '../middleware/auth.middleware.js'
import * as service from '../services/google-integration.service.js'
import { AppError } from '../utils/errors.js'

export async function connect(req: AuthedRequest, res: Response) {
  res.json(await service.connect(req.user!.id))
}

export async function callback(req: Request, res: Response) {
  const code = typeof req.query.code === 'string' ? req.query.code : ''
  const state = typeof req.query.state === 'string' ? req.query.state : ''
  if (!code || !state) throw new AppError('Missing code or state', 400)
  const redirectTo = await service.callback(code, state)
  res.redirect(redirectTo)
}

export async function status(req: AuthedRequest, res: Response) {
  res.json(await service.status(req.user!.id))
}

export async function disconnect(req: AuthedRequest, res: Response) {
  res.json(await service.disconnect(req.user!.id, (req.validated ?? {}) as DisconnectGooglePayload))
}

export async function listProperties(req: AuthedRequest, res: Response) {
  res.json(await service.listProperties(req.user!.id))
}

export async function listGaProperties(req: AuthedRequest, res: Response) {
  res.json(await service.listGaProperties(req.user!.id))
}

export async function pickerSession(req: AuthedRequest, res: Response) {
  res.json(
    await service.getPickerSession(
      req.user!.id,
      (req.validated ?? {}) as GooglePickerSessionPayload,
    ),
  )
}
