import type { Response } from 'express'
import type {
  CreateUserRolePayload,
  EditUserRolePayload,
  GetUserRolesPayload,
  RemoveUserRolePayload,
} from '@seo/shared'
import type { AuthedRequest } from '../middleware/auth.middleware.js'
import * as userRoleService from '../services/user-role.service.js'

export async function getList(req: AuthedRequest, res: Response) {
  const payload = req.validated as GetUserRolesPayload
  res.json(await userRoleService.getUserRoles(payload))
}

export async function create(req: AuthedRequest, res: Response) {
  const payload = req.validated as CreateUserRolePayload
  const result = await userRoleService.createUserRole(req.user!.id, payload)
  res.status(201).json(result)
}

export async function edit(req: AuthedRequest, res: Response) {
  const payload = req.validated as EditUserRolePayload
  res.json(await userRoleService.editUserRole(req.user!.id, payload))
}

export async function remove(req: AuthedRequest, res: Response) {
  const payload = req.validated as RemoveUserRolePayload
  res.json(await userRoleService.removeUserRoles(req.user!.id, payload))
}
