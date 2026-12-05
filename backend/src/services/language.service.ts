import {
  paginatedMeta,
  successResponse,
  type CreateLanguagePayload,
  type EditLanguagePayload,
  type GetLanguagesPayload,
  type RemoveLanguagePayload,
} from '@seo/shared'
import { mapLanguageToDTO } from '../mappers/language.mapper.js'
import * as languageRepo from '../repositories/language.repository.js'
import { AppError, NotFoundError } from '../utils/errors.js'
import { recordAudit } from './audit-log.service.js'

export async function getLanguages(payload: GetLanguagesPayload) {
  const { rows, total } = await languageRepo.listLanguages({
    page: payload.page,
    limit: payload.limit,
    search: payload.search,
    sort: payload.sort,
  })
  return successResponse({
    items: rows.map(mapLanguageToDTO),
    meta: paginatedMeta(payload.page, payload.limit, total),
  })
}

export async function createLanguage(actorUserId: string, payload: CreateLanguagePayload) {
  const existing = await languageRepo.findLanguageByCode(payload.code)
  if (existing) throw new AppError('Language code already exists', 400)

  const row = await languageRepo.createLanguage({
    name: payload.name,
    code: payload.code,
    priority: payload.priority,
    main: payload.main,
    active: payload.active,
  })

  if (row.main) {
    await languageRepo.clearMainExcept(row.id)
  }

  await recordAudit({
    resourceType: 'language',
    resourceId: row.id,
    action: 'create',
    before: null,
    after: row,
    createdBy: actorUserId,
  })

  return successResponse(mapLanguageToDTO(row), 'Created', 201)
}

export async function editLanguage(actorUserId: string, payload: EditLanguagePayload) {
  const existing = await languageRepo.findLanguageById(payload.id)
  if (!existing) throw new NotFoundError('Language not found')

  if (payload.code && payload.code !== existing.code) {
    const clash = await languageRepo.findLanguageByCode(payload.code)
    if (clash) throw new AppError('Language code already exists', 400)
  }

  const nextMain = payload.main ?? existing.main
  const row = await languageRepo.updateLanguage(payload.id, {
    name: payload.name ?? existing.name,
    code: payload.code ?? existing.code,
    priority: payload.priority ?? existing.priority,
    main: nextMain,
    active: payload.active ?? existing.active,
    updatedAt: new Date(),
  })
  if (!row) throw new NotFoundError('Language not found')

  if (row.main) {
    await languageRepo.clearMainExcept(row.id)
  }

  await recordAudit({
    resourceType: 'language',
    resourceId: row.id,
    action: 'edit',
    before: existing,
    after: row,
    createdBy: actorUserId,
  })

  return successResponse(mapLanguageToDTO(row), 'Updated')
}

export async function removeLanguages(actorUserId: string, payload: RemoveLanguagePayload) {
  const rows = await languageRepo.removeLanguages(payload.ids)
  if (rows.length === 0) throw new NotFoundError('Language not found')

  for (const row of rows) {
    await recordAudit({
      resourceType: 'language',
      resourceId: row.id,
      action: 'remove',
      before: row,
      after: null,
      createdBy: actorUserId,
    })
  }

  return successResponse(rows.map(mapLanguageToDTO), 'Removed')
}
