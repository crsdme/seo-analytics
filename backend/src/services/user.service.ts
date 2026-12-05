import bcrypt from 'bcryptjs'
import {
  paginatedMeta,
  successResponse,
  type CreateUserPayload,
  type EditUserPayload,
  type GetUsersPayload,
  type RemoveUserPayload,
} from '@seo/shared'
import { mapUserToDTO } from '../mappers/user.mapper.js'
import * as userRoleRepo from '../repositories/user-role.repository.js'
import * as userRepo from '../repositories/user.repository.js'
import { AppError, NotFoundError } from '../utils/errors.js'
import { recordAudit } from './audit-log.service.js'

export async function getUsers(payload: GetUsersPayload) {
  const { rows, total } = await userRepo.listUsers({
    page: payload.page,
    limit: payload.limit,
    search: payload.search,
    roleId: payload.roleId,
    sort: payload.sort,
  })
  return successResponse({
    items: rows.map(mapUserToDTO),
    meta: paginatedMeta(payload.page, payload.limit, total),
  })
}

export async function createUser(actorUserId: string, payload: CreateUserPayload) {
  const role = await userRoleRepo.findUserRoleById(payload.roleId)
  if (!role) throw new AppError('Role not found', 400)

  const existing = await userRepo.findUserByLogin(payload.login)
  if (existing) throw new AppError('Login already exists', 400)

  const passwordHash = await bcrypt.hash(payload.password, 10)
  const row = await userRepo.createUser({
    name: payload.name,
    login: payload.login,
    passwordHash,
    roleId: payload.roleId,
    active: payload.active,
  })
  const withRole = await userRepo.findUserRowById(row.id)

  await recordAudit({
    resourceType: 'user',
    resourceId: row.id,
    action: 'create',
    before: null,
    after: row,
    createdBy: actorUserId,
    omit: ['roleName'],
  })

  return successResponse(mapUserToDTO(withRole!), 'Created', 201)
}

export async function editUser(actorUserId: string, payload: EditUserPayload) {
  const existing = await userRepo.findUserRowById(payload.id)
  if (!existing) throw new NotFoundError('User not found')

  if (payload.roleId) {
    const role = await userRoleRepo.findUserRoleById(payload.roleId)
    if (!role) throw new AppError('Role not found', 400)
  }

  if (payload.login && payload.login !== existing.login) {
    const clash = await userRepo.findUserByLogin(payload.login)
    if (clash) throw new AppError('Login already exists', 400)
  }

  const passwordHash = payload.password
    ? await bcrypt.hash(payload.password, 10)
    : undefined

  const row = await userRepo.updateUser(payload.id, {
    name: payload.name ?? existing.name,
    login: payload.login ?? existing.login,
    ...(passwordHash ? { passwordHash } : {}),
    roleId: payload.roleId ?? existing.roleId,
    active: payload.active ?? existing.active,
    updatedAt: new Date(),
  })
  if (!row) throw new NotFoundError('User not found')

  await recordAudit({
    resourceType: 'user',
    resourceId: row.id,
    action: 'edit',
    before: existing,
    after: row,
    createdBy: actorUserId,
    omit: ['roleName'],
  })

  const withRole = await userRepo.findUserRowById(row.id)
  return successResponse(mapUserToDTO(withRole!), 'Updated')
}

export async function removeUsers(actorUserId: string, payload: RemoveUserPayload) {
  const rows = await userRepo.removeUsers(payload.ids)
  if (rows.length === 0) throw new NotFoundError('User not found')

  for (const row of rows) {
    await recordAudit({
      resourceType: 'user',
      resourceId: row.id,
      action: 'remove',
      before: row,
      after: null,
      createdBy: actorUserId,
      omit: ['roleName'],
    })
  }

  return successResponse(
    rows.map(r => mapUserToDTO({ ...r, roleName: null })),
    'Removed',
  )
}
