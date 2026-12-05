import {
  paginatedMeta,
  successResponse,
  type CreatePageGroupPayload,
  type EditPageGroupPayload,
  type GetPageGroupsPayload,
  type RemovePageGroupPayload,
} from '@seo/shared'
import { mapPageGroupToDTO } from '../mappers/page-group.mapper.js'
import * as groupRepo from '../repositories/page-group.repository.js'
import { NotFoundError } from '../utils/errors.js'
import { toListAccess } from '../utils/repo-access.js'
import { assertProjectAccess, resolveAccessScope } from './project-access.service.js'
import { recordAudit } from './audit-log.service.js'

async function assertProjectOwner(projectId: string, userId: string) {
  return assertProjectAccess(projectId, userId)
}

export async function getPageGroups(userId: string, payload: GetPageGroupsPayload) {
  if (payload.projectId) await assertProjectOwner(payload.projectId, userId)
  const access = payload.projectId
    ? { all: true as const }
    : toListAccess(await resolveAccessScope(userId))
  const { rows, total } = await groupRepo.listGroups({
    ...access,
    projectId: payload.projectId,
    page: payload.page,
    limit: payload.limit,
    search: payload.search,
    sort: payload.sort,
  })
  return successResponse({
    items: rows.map(mapPageGroupToDTO),
    meta: paginatedMeta(payload.page, payload.limit, total),
  })
}

export async function createPageGroup(userId: string, payload: CreatePageGroupPayload) {
  await assertProjectOwner(payload.projectId, userId)
  const row = await groupRepo.create({
    projectId: payload.projectId,
    name: payload.name,
    color: payload.color ?? '#64748b',
  })

  await recordAudit({
    resourceType: 'page-group',
    resourceId: row.id,
    action: 'create',
    before: null,
    after: row,
    createdBy: userId,
  })

  return successResponse(mapPageGroupToDTO(row), 'Created', 201)
}

export async function editPageGroup(userId: string, payload: EditPageGroupPayload) {
  const existing = await groupRepo.findById(payload.id)
  if (!existing) throw new NotFoundError('Group not found')
  await assertProjectOwner(existing.projectId, userId)
  const row = await groupRepo.update(payload.id, {
    name: payload.name,
    color: payload.color === undefined ? existing.color : payload.color,
    updatedAt: new Date(),
  })
  if (!row) throw new NotFoundError('Group not found')

  await recordAudit({
    resourceType: 'page-group',
    resourceId: row.id,
    action: 'edit',
    before: existing,
    after: row,
    createdBy: userId,
  })

  return successResponse(mapPageGroupToDTO(row), 'Updated')
}

export async function removePageGroup(userId: string, payload: RemovePageGroupPayload) {
  const existing = await groupRepo.findByIds(payload.ids)
  if (existing.length === 0) throw new NotFoundError('Group not found')
  for (const group of existing) {
    await assertProjectOwner(group.projectId, userId)
  }
  const rows = await groupRepo.removeMany(payload.ids)

  for (const row of rows) {
    await recordAudit({
      resourceType: 'page-group',
      resourceId: row.id,
      action: 'remove',
      before: row,
      after: null,
      createdBy: userId,
    })
  }

  return successResponse(rows.map(mapPageGroupToDTO), 'Removed')
}
