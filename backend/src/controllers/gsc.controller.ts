import type { Response } from 'express'
import type {
  GetGscOverviewPayload,
  GetGscSyncStatusPayload,
  SyncGscPayload,
} from '@seo/shared'
import type { AuthedRequest } from '../middleware/auth.middleware.js'
import * as service from '../services/gsc.service.js'

export async function getOverview(req: AuthedRequest, res: Response) {
  res.json(await service.getOverview(req.user!.id, req.validated as GetGscOverviewPayload))
}

export async function sync(req: AuthedRequest, res: Response) {
  res.json(await service.syncPerformance(req.user!.id, req.validated as SyncGscPayload))
}

export async function getSyncStatus(req: AuthedRequest, res: Response) {
  res.json(
    await service.getSyncStatus(req.user!.id, req.validated as GetGscSyncStatusPayload),
  )
}
