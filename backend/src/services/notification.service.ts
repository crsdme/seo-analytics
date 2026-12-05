import {
  NOTIFICATION_TYPES,
  paginatedMeta,
  successResponse,
  type EditNotificationPrefsPayload,
  type GetNotificationsPayload,
  type MarkNotificationsReadPayload,
} from '@seo/shared'
import { mapNotificationToDTO, mapPrefsToDTO } from '../mappers/notification.mapper.js'
import * as notificationRepo from '../repositories/notification.repository.js'

export async function getNotifications(userId: string, payload: GetNotificationsPayload) {
  const { rows, total } = await notificationRepo.listNotifications({
    userId,
    page: payload.page,
    limit: payload.limit,
    unreadOnly: payload.unreadOnly,
  })
  return successResponse({
    items: rows.map(mapNotificationToDTO),
    meta: paginatedMeta(payload.page, payload.limit, total),
  })
}

export async function getUnreadCount(userId: string) {
  const count = await notificationRepo.countUnread(userId)
  return successResponse({ count })
}

export async function markRead(userId: string, payload: MarkNotificationsReadPayload) {
  const updated = payload.all
    ? await notificationRepo.markRead({ userId, all: true })
    : await notificationRepo.markRead({ userId, ids: payload.ids })
  return successResponse({ updated })
}

export async function getPrefs(userId: string) {
  const rows = await notificationRepo.listPrefs(userId)
  return successResponse({ items: mapPrefsToDTO(rows) })
}

export async function editPrefs(userId: string, payload: EditNotificationPrefsPayload) {
  const allowed = new Set(NOTIFICATION_TYPES)
  const items = payload.items.filter(i => allowed.has(i.type))
  await notificationRepo.upsertPrefs(userId, items)
  const rows = await notificationRepo.listPrefs(userId)
  return successResponse({ items: mapPrefsToDTO(rows) }, 'Updated')
}
