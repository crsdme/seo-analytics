import type { Response } from 'express'
import type {
  BindDrivePayload,
  EnsureDriveTreePayload,
  GenerateDriveTemplatesPayload,
  GetDriveListPayload,
} from '@seo/shared'
import type { AuthedRequest } from '../middleware/auth.middleware.js'
import * as service from '../services/drive.service.js'

export async function bind(req: AuthedRequest, res: Response) {
  res.json(await service.bindFolder(req.user!.id, req.validated as BindDrivePayload))
}

export async function list(req: AuthedRequest, res: Response) {
  res.json(await service.listFolder(req.user!.id, req.validated as GetDriveListPayload))
}

export async function ensureTree(req: AuthedRequest, res: Response) {
  res.json(await service.ensureTree(req.user!.id, req.validated as EnsureDriveTreePayload))
}

export async function generateTemplates(req: AuthedRequest, res: Response) {
  res.json(
    await service.generateTemplates(req.user!.id, req.validated as GenerateDriveTemplatesPayload),
  )
}
