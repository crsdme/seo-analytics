import type { Response } from 'express'
import type {
  CreateLinkCategoryPayload,
  EditLinkCategoryPayload,
  GetLinkCategoriesPayload,
  RemoveLinkCategoryPayload,
} from '@seo/shared'
import type { AuthedRequest } from '../middleware/auth.middleware.js'
import * as service from '../services/link-category.service.js'

export async function getList(req: AuthedRequest, res: Response) {
  res.json(await service.getLinkCategories(req.user!.id, req.validated as GetLinkCategoriesPayload))
}

export async function create(req: AuthedRequest, res: Response) {
  const result = await service.createLinkCategory(req.user!.id, req.validated as CreateLinkCategoryPayload)
  res.status(201).json(result)
}

export async function edit(req: AuthedRequest, res: Response) {
  res.json(await service.editLinkCategory(req.user!.id, req.validated as EditLinkCategoryPayload))
}

export async function remove(req: AuthedRequest, res: Response) {
  res.json(await service.removeLinkCategory(req.user!.id, req.validated as RemoveLinkCategoryPayload))
}
