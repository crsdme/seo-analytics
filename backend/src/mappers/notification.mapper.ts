import type { NotificationDTO, NotificationPrefItem, NotificationType } from '@seo/shared'
import { NOTIFICATION_TYPES } from '@seo/shared'
import type { NotificationPreferenceRow, NotificationRow } from '../db/schema.js'
import { toIso, toIsoRequired } from '../utils/dates.js'

export function mapNotificationToDTO(row: NotificationRow): NotificationDTO {
  return {
    id: row.id,
    type: row.type,
    projectId: row.projectId,
    entityType: row.entityType,
    entityId: row.entityId,
    title: row.title,
    body: row.body,
    href: row.href,
    readAt: toIso(row.readAt),
    createdAt: toIsoRequired(row.createdAt),
  }
}

export function mapPrefsToDTO(rows: NotificationPreferenceRow[]): NotificationPrefItem[] {
  const byType = new Map(rows.map(r => [r.type, r.enabled]))
  return NOTIFICATION_TYPES.map((type: NotificationType) => ({
    type,
    enabled: byType.has(type) ? Boolean(byType.get(type)) : true,
  }))
}
