import type { Response } from 'express'
import type {
  CreatePageGroupPayload,
  EditPageGroupPayload,
  GetPageGroupsPayload,
  RemovePageGroupPayload,
} from '@seo/shared'
import type { AuthedRequest } from '../middleware/auth.middleware.js'
import * as service from '../services/page-group.service.js'

export async function getList(req: AuthedRequest, res: Response) {
  res.json(await service.getPageGroups(req.user!.id, req.validated as GetPageGroupsPayload))
}

export async function create(req: AuthedRequest, res: Response) {
  const result = await service.createPageGroup(req.user!.id, req.validated as CreatePageGroupPayload)
  res.status(201).json(result)
}

export async function edit(req: AuthedRequest, res: Response) {
  res.json(await service.editPageGroup(req.user!.id, req.validated as EditPageGroupPayload))
}

export async function remove(req: AuthedRequest, res: Response) {
  res.json(await service.removePageGroup(req.user!.id, req.validated as RemovePageGroupPayload))
}
