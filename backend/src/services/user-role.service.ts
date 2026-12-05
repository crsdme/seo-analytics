import {
  paginatedMeta,
  successResponse,
  type CreateUserRolePayload,
  type EditUserRolePayload,
  type GetUserRolesPayload,
  type RemoveUserRolePayload,
} from '@seo/shared'
import { mapUserRoleToDTO } from '../mappers/user-role.mapper.js'
import * as userRoleRepo from '../repositories/user-role.repository.js'
import { AppError, NotFoundError } from '../utils/errors.js'
import { recordAudit } from './audit-log.service.js'

export async function getUserRoles(payload: GetUserRolesPayload) {
  const { rows, total } = await userRoleRepo.listUserRoles({
    page: payload.page,
    limit: payload.limit,
    search: payload.search,
    sort: payload.sort,
  })
  return successResponse({
    items: rows.map(mapUserRoleToDTO),
    meta: paginatedMeta(payload.page, payload.limit, total),
  })
}

export async function createUserRole(actorUserId: string, payload: CreateUserRolePayload) {
  const existing = await userRoleRepo.findUserRoleByName(payload.name)
  if (existing) throw new AppError('Role name already exists', 400)

  const row = await userRoleRepo.createUserRole({
    name: payload.name,
    permissions: payload.permissions,
    active: payload.active,
  })

  await recordAudit({
    resourceType: 'user-role',
    resourceId: row.id,
    action: 'create',
    before: null,
    after: row,
    createdBy: actorUserId,
  })

  return successResponse(mapUserRoleToDTO(row), 'Created', 201)
}

export async function editUserRole(actorUserId: string, payload: EditUserRolePayload) {
  const existing = await userRoleRepo.findUserRoleById(payload.id)
  if (!existing) throw new NotFoundError('Role not found')

  if (payload.name && payload.name !== existing.name) {
    const clash = await userRoleRepo.findUserRoleByName(payload.name)
    if (clash) throw new AppError('Role name already exists', 400)
  }

  const row = await userRoleRepo.updateUserRole(payload.id, {
    name: payload.name ?? existing.name,
    permissions: payload.permissions ?? existing.permissions,
    active: payload.active ?? existing.active,
    updatedAt: new Date(),
  })
  if (!row) throw new NotFoundError('Role not found')

  await recordAudit({
    resourceType: 'user-role',
    resourceId: row.id,
    action: 'edit',
    before: existing,
    after: row,
    createdBy: actorUserId,
  })

  return successResponse(mapUserRoleToDTO(row), 'Updated')
}

export async function removeUserRoles(actorUserId: string, payload: RemoveUserRolePayload) {
  for (const id of payload.ids) {
    const inUse = await userRoleRepo.countUsersWithRole(id)
    if (inUse > 0) {
      throw new AppError('Cannot remove a role that is assigned to users', 400)
    }
  }
  const rows = await userRoleRepo.removeUserRoles(payload.ids)
  if (rows.length === 0) throw new NotFoundError('Role not found')

  for (const row of rows) {
    await recordAudit({
      resourceType: 'user-role',
      resourceId: row.id,
      action: 'remove',
      before: row,
      after: null,
      createdBy: actorUserId,
    })
  }

  return successResponse(rows.map(mapUserRoleToDTO), 'Removed')
}
