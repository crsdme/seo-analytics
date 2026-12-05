import type { Response } from 'express'
import type { CreateLinkDiscoverPayload, GetLinkDiscoverPayload } from '@seo/shared'
import type { AuthedRequest } from '../middleware/auth.middleware.js'
import * as service from '../services/link-discover.service.js'

export async function create(req: AuthedRequest, res: Response) {
  const result = await service.createDiscover(
    req.user!.id,
    req.validated as CreateLinkDiscoverPayload,
  )
  res.status(201).json(result)
}

export async function get(req: AuthedRequest, res: Response) {
  res.json(await service.getDiscover(req.user!.id, req.validated as GetLinkDiscoverPayload))
}
