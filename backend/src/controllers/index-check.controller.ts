import type { Response } from 'express'
import type {
  CreateIndexCheckPayload,
  GetIndexCheckPayload,
  PauseIndexCheckPayload,
  ResumeIndexCheckPayload,
} from '@seo/shared'
import type { AuthedRequest } from '../middleware/auth.middleware.js'
import * as service from '../services/index-check.service.js'

export async function create(req: AuthedRequest, res: Response) {
  const result = await service.createIndexCheck(
    req.user!.id,
    req.validated as CreateIndexCheckPayload,
  )
  res.status(201).json(result)
}

export async function get(req: AuthedRequest, res: Response) {
  res.json(await service.getIndexCheck(req.user!.id, req.validated as GetIndexCheckPayload))
}

export async function pause(req: AuthedRequest, res: Response) {
  res.json(await service.pauseIndexCheck(req.user!.id, req.validated as PauseIndexCheckPayload))
}

export async function resume(req: AuthedRequest, res: Response) {
  res.json(await service.resumeIndexCheck(req.user!.id, req.validated as ResumeIndexCheckPayload))
}
