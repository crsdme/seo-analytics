import {
  paginatedMeta,
  successResponse,
  type CreateKeywordSegmentPayload,
  type EditKeywordSegmentPayload,
  type GetKeywordSegmentsPayload,
  type RemoveKeywordSegmentPayload,
} from '@seo/shared'
import { mapKeywordSegmentToDTO } from '../mappers/keyword-segment.mapper.js'
import * as segmentRepo from '../repositories/keyword-segment.repository.js'
import { AppError, NotFoundError } from '../utils/errors.js'
import { toListAccess } from '../utils/repo-access.js'
import { assertProjectAccess, resolveAccessScope } from './project-access.service.js'
import { recordAudit } from './audit-log.service.js'

async function assertProjectOwner(projectId: string, userId: string) {
  return assertProjectAccess(projectId, userId)
}

export async function getKeywordSegments(userId: string, payload: GetKeywordSegmentsPayload) {
  if (payload.projectId) await assertProjectOwner(payload.projectId, userId)
  const access = payload.projectId
    ? { all: true as const }
    : toListAccess(await resolveAccessScope(userId))
  const { rows, total } = await segmentRepo.listSegments({
    ...access,
    projectId: payload.projectId,
    page: payload.page,
    limit: payload.limit,
    search: payload.search,
    sort: payload.sort,
  })
  return successResponse({
    items: rows.map(mapKeywordSegmentToDTO),
    meta: paginatedMeta(payload.page, payload.limit, total),
  })
}

export async function createKeywordSegment(userId: string, payload: CreateKeywordSegmentPayload) {
  await assertProjectOwner(payload.projectId, userId)
  const existing = await segmentRepo.findByProjectAndName(payload.projectId, payload.name)
  if (existing) throw new AppError('Segment already exists in this project', 400)

  const row = await segmentRepo.create({
    projectId: payload.projectId,
    name: payload.name.trim(),
    color: payload.color ?? '#64748b',
  })

  await recordAudit({
    resourceType: 'keyword-segment',
    resourceId: row.id,
    action: 'create',
    before: null,
    after: row,
    createdBy: userId,
  })

  return successResponse(mapKeywordSegmentToDTO(row), 'Created', 201)
}

export async function editKeywordSegment(userId: string, payload: EditKeywordSegmentPayload) {
  const existing = await segmentRepo.findById(payload.id)
  if (!existing) throw new NotFoundError('Segment not found')
  await assertProjectOwner(existing.projectId, userId)

  if (payload.name.trim().toLowerCase() !== existing.name.toLowerCase()) {
    const clash = await segmentRepo.findByProjectAndName(existing.projectId, payload.name)
    if (clash && clash.id !== existing.id) {
      throw new AppError('Segment already exists in this project', 400)
    }
  }

  const row = await segmentRepo.update(payload.id, {
    name: payload.name.trim(),
    color: payload.color === undefined ? existing.color : payload.color,
    updatedAt: new Date(),
  })
  if (!row) throw new NotFoundError('Segment not found')

  await recordAudit({
    resourceType: 'keyword-segment',
    resourceId: row.id,
    action: 'edit',
    before: existing,
    after: row,
    createdBy: userId,
  })

  return successResponse(mapKeywordSegmentToDTO(row), 'Updated')
}

export async function removeKeywordSegment(userId: string, payload: RemoveKeywordSegmentPayload) {
  const existing = await segmentRepo.findByIds(payload.ids)
  if (existing.length === 0) throw new NotFoundError('Segment not found')
  for (const seg of existing) {
    await assertProjectOwner(seg.projectId, userId)
  }
  const rows = await segmentRepo.removeMany(payload.ids)

  for (const row of rows) {
    await recordAudit({
      resourceType: 'keyword-segment',
      resourceId: row.id,
      action: 'remove',
      before: row,
      after: null,
      createdBy: userId,
    })
  }

  return successResponse(rows.map(mapKeywordSegmentToDTO), 'Removed')
}
