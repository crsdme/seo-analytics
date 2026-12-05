import {
  paginatedMeta,
  successResponse,
  type CreateProjectPayload,
  type EditProjectPayload,
  type GetProjectsPayload,
  type RemoveProjectPayload,
} from '@seo/shared'
import { mapProjectToDTO } from '../mappers/project.mapper.js'
import * as projectRepo from '../repositories/project.repository.js'
import { AppError, ForbiddenError, NotFoundError } from '../utils/errors.js'
import { recordAudit } from './audit-log.service.js'

async function assertOwner(projectId: string, userId: string) {
  const project = await projectRepo.findProjectById(projectId)
  if (!project) throw new NotFoundError('Project not found')
  if (project.ownerId !== userId) throw new ForbiddenError()
  return project
}

export async function getProjects(userId: string, payload: GetProjectsPayload) {
  const { rows, total } = await projectRepo.listProjects({
    ownerId: userId,
    page: payload.page,
    limit: payload.limit,
    search: payload.search,
    sort: payload.sort,
  })
  return successResponse({
    items: rows.map(mapProjectToDTO),
    meta: paginatedMeta(payload.page, payload.limit, total),
  })
}

export async function getProject(userId: string, id: string) {
  const project = await assertOwner(id, userId)
  return successResponse(mapProjectToDTO(project))
}

export async function createProject(userId: string, payload: CreateProjectPayload) {
  const existing = await projectRepo.findProjectByOwnerAndDomain(userId, payload.domain)
  if (existing) throw new AppError('Project with this domain already exists', 400)

  const row = await projectRepo.createProject({
    ownerId: userId,
    name: payload.name,
    domain: payload.domain,
    priority: payload.priority ?? 0,
  })

  await recordAudit({
    resourceType: 'project',
    resourceId: row.id,
    action: 'create',
    before: null,
    after: row,
    createdBy: userId,
  })

  return successResponse(mapProjectToDTO(row), 'Created', 201)
}

export async function editProject(userId: string, payload: EditProjectPayload) {
  const before = await assertOwner(payload.id, userId)

  if (payload.domain && payload.domain !== before.domain) {
    const clash = await projectRepo.findProjectByOwnerAndDomain(userId, payload.domain)
    if (clash) throw new AppError('Project with this domain already exists', 400)
  }

  const row = await projectRepo.updateProject(payload.id, {
    name: payload.name,
    domain: payload.domain,
    priority: payload.priority === undefined ? before.priority : payload.priority,
    gscPropertyUri:
      payload.gscPropertyUri === undefined ? before.gscPropertyUri : payload.gscPropertyUri,
    gaPropertyId:
      payload.gaPropertyId === undefined ? before.gaPropertyId : payload.gaPropertyId,
    driveFolderId:
      payload.driveFolderId === undefined ? before.driveFolderId : payload.driveFolderId,
    contentSelector:
      payload.contentSelector === undefined ? before.contentSelector : payload.contentSelector,
    googleConnectionId:
      payload.googleConnectionId === undefined
        ? before.googleConnectionId
        : payload.googleConnectionId,
    updatedAt: new Date(),
  })
  if (!row) throw new NotFoundError('Project not found')

  await recordAudit({
    resourceType: 'project',
    resourceId: row.id,
    action: 'edit',
    before,
    after: row,
    createdBy: userId,
  })

  return successResponse(mapProjectToDTO(row), 'Updated')
}

export async function removeProject(userId: string, payload: RemoveProjectPayload) {
  const existing = await projectRepo.findProjectsByIds(payload.ids)
  if (existing.length === 0) throw new NotFoundError('Project not found')
  for (const project of existing) {
    if (project.ownerId !== userId) throw new ForbiddenError()
  }
  const rows = await projectRepo.removeProjects(payload.ids)

  for (const row of rows) {
    await recordAudit({
      resourceType: 'project',
      resourceId: row.id,
      action: 'remove',
      before: row,
      after: null,
      createdBy: userId,
    })
  }

  return successResponse(rows.map(mapProjectToDTO), 'Removed')
}
