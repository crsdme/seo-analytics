import type { Response } from 'express'
import type {
  CreateKeywordSegmentPayload,
  EditKeywordSegmentPayload,
  GetKeywordSegmentsPayload,
  RemoveKeywordSegmentPayload,
} from '@seo/shared'
import type { AuthedRequest } from '../middleware/auth.middleware.js'
import * as service from '../services/keyword-segment.service.js'

export async function getList(req: AuthedRequest, res: Response) {
  res.json(await service.getKeywordSegments(req.user!.id, req.validated as GetKeywordSegmentsPayload))
}

export async function create(req: AuthedRequest, res: Response) {
  const result = await service.createKeywordSegment(
    req.user!.id,
    req.validated as CreateKeywordSegmentPayload,
  )
  res.status(201).json(result)
}

export async function edit(req: AuthedRequest, res: Response) {
  res.json(
    await service.editKeywordSegment(req.user!.id, req.validated as EditKeywordSegmentPayload),
  )
}

export async function remove(req: AuthedRequest, res: Response) {
  res.json(
    await service.removeKeywordSegment(req.user!.id, req.validated as RemoveKeywordSegmentPayload),
  )
}
