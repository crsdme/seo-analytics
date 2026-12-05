import {
  paginatedMeta,
  successResponse,
  type CreateLinkCategoryPayload,
  type EditLinkCategoryPayload,
  type GetLinkCategoriesPayload,
  type RemoveLinkCategoryPayload,
} from '@seo/shared'
import { mapLinkCategoryToDTO } from '../mappers/link-category.mapper.js'
import * as categoryRepo from '../repositories/link-category.repository.js'
import * as projectRepo from '../repositories/project.repository.js'
import { ForbiddenError, NotFoundError } from '../utils/errors.js'
import { recordAudit } from './audit-log.service.js'

async function assertProjectOwner(projectId: string, userId: string) {
  const project = await projectRepo.findProjectById(projectId)
  if (!project) throw new NotFoundError('Project not found')
  if (project.ownerId !== userId) throw new ForbiddenError()
  return project
}

export async function getLinkCategories(userId: string, payload: GetLinkCategoriesPayload) {
  if (payload.projectId) await assertProjectOwner(payload.projectId, userId)
  const { rows, total } = await categoryRepo.listCategories({
    ownerId: userId,
    projectId: payload.projectId,
    page: payload.page,
    limit: payload.limit,
    search: payload.search,
    sort: payload.sort,
  })
  return successResponse({
    items: rows.map(mapLinkCategoryToDTO),
    meta: paginatedMeta(payload.page, payload.limit, total),
  })
}

export async function createLinkCategory(userId: string, payload: CreateLinkCategoryPayload) {
  await assertProjectOwner(payload.projectId, userId)
  const row = await categoryRepo.create({
    projectId: payload.projectId,
    name: payload.name,
    color: payload.color ?? '#64748b',
  })

  await recordAudit({
    resourceType: 'link-category',
    resourceId: row.id,
    action: 'create',
    before: null,
    after: row,
    createdBy: userId,
  })

  return successResponse(mapLinkCategoryToDTO(row), 'Created', 201)
}

export async function editLinkCategory(userId: string, payload: EditLinkCategoryPayload) {
  const existing = await categoryRepo.findById(payload.id)
  if (!existing) throw new NotFoundError('Category not found')
  await assertProjectOwner(existing.projectId, userId)
  const row = await categoryRepo.update(payload.id, {
    name: payload.name,
    color: payload.color === undefined ? existing.color : payload.color,
    updatedAt: new Date(),
  })
  if (!row) throw new NotFoundError('Category not found')

  await recordAudit({
    resourceType: 'link-category',
    resourceId: row.id,
    action: 'edit',
    before: existing,
    after: row,
    createdBy: userId,
  })

  return successResponse(mapLinkCategoryToDTO(row), 'Updated')
}

export async function removeLinkCategory(userId: string, payload: RemoveLinkCategoryPayload) {
  const existing = await categoryRepo.findByIds(payload.ids)
  if (existing.length === 0) throw new NotFoundError('Category not found')
  for (const cat of existing) {
    await assertProjectOwner(cat.projectId, userId)
  }
  const rows = await categoryRepo.removeMany(payload.ids)

  for (const row of rows) {
    await recordAudit({
      resourceType: 'link-category',
      resourceId: row.id,
      action: 'remove',
      before: row,
      after: null,
      createdBy: userId,
    })
  }

  return successResponse(rows.map(mapLinkCategoryToDTO), 'Removed')
}
