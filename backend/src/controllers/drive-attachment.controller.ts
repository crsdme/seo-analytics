import type { Response } from 'express'
import type {
  AttachDriveAttachmentPayload,
  DetachDriveAttachmentsPayload,
  GetDriveAttachmentsPayload,
} from '@seo/shared'
import type { AuthedRequest } from '../middleware/auth.middleware.js'
import * as service from '../services/drive-attachment.service.js'

export async function getList(req: AuthedRequest, res: Response) {
  res.json(await service.getAttachments(req.user!.id, req.validated as GetDriveAttachmentsPayload))
}

export async function attach(req: AuthedRequest, res: Response) {
  const result = await service.attach(req.user!.id, req.validated as AttachDriveAttachmentPayload)
  res.status(result.code === 201 ? 201 : 200).json(result)
}

export async function detach(req: AuthedRequest, res: Response) {
  res.json(await service.detach(req.user!.id, req.validated as DetachDriveAttachmentsPayload))
}
