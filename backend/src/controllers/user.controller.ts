import type { Response } from 'express'
import type {
  CreateUserPayload,
  EditUserPayload,
  GetUsersPayload,
  RemoveUserPayload,
} from '@seo/shared'
import type { AuthedRequest } from '../middleware/auth.middleware.js'
import * as userService from '../services/user.service.js'

export async function getList(req: AuthedRequest, res: Response) {
  const payload = req.validated as GetUsersPayload
  res.json(await userService.getUsers(payload))
}

export async function create(req: AuthedRequest, res: Response) {
  const payload = req.validated as CreateUserPayload
  const result = await userService.createUser(req.user!.id, payload)
  res.status(201).json(result)
}

export async function edit(req: AuthedRequest, res: Response) {
  const payload = req.validated as EditUserPayload
  res.json(await userService.editUser(req.user!.id, payload))
}

export async function remove(req: AuthedRequest, res: Response) {
  const payload = req.validated as RemoveUserPayload
  res.json(await userService.removeUsers(req.user!.id, payload))
}
