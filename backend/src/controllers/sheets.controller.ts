import type { Response } from 'express'
import type {
  PublishDomainSheetPayload,
  RefreshMasterSheetPayload,
  SyncSheetsPayload,
} from '@seo/shared'
import type { AuthedRequest } from '../middleware/auth.middleware.js'
import * as service from '../services/sheets.service.js'

export async function publishDomain(req: AuthedRequest, res: Response) {
  res.json(
    await service.publishDomain(req.user!.id, req.validated as PublishDomainSheetPayload),
  )
}

export async function refreshMaster(req: AuthedRequest, res: Response) {
  res.json(
    await service.refreshMaster(req.user!.id, req.validated as RefreshMasterSheetPayload),
  )
}

export async function sync(req: AuthedRequest, res: Response) {
  res.json(
    await service.syncSheets(req.user!.id, req.validated as SyncSheetsPayload),
  )
}
