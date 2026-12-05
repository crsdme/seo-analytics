import { and, count, desc, eq, inArray, isNull } from 'drizzle-orm'
import { db } from '../db/client.js'
import {
  notificationPreferences,
  notifications,
  type NotificationInsert,
  type NotificationPreferenceRow,
  type NotificationRow,
} from '../db/schema.js'

export async function listNotifications(payload: {
  userId: string
  page: number
  limit: number
  unreadOnly?: boolean
}): Promise<{ rows: NotificationRow[]; total: number }> {
  const conditions = [eq(notifications.userId, payload.userId)]
  if (payload.unreadOnly) conditions.push(isNull(notifications.readAt))
  const where = and(...conditions)

  const [{ value: total }] = await db.select({ value: count() }).from(notifications).where(where)
  const rows = await db
    .select()
    .from(notifications)
    .where(where)
    .orderBy(desc(notifications.createdAt))
    .limit(payload.limit)
    .offset((payload.page - 1) * payload.limit)

  return { rows, total: Number(total) }
}

export async function countUnread(userId: string): Promise<number> {
  const [{ value }] = await db
    .select({ value: count() })
    .from(notifications)
    .where(and(eq(notifications.userId, userId), isNull(notifications.readAt)))
  return Number(value)
}

export async function markRead(params: {
  userId: string
  ids?: string[]
  all?: boolean
}): Promise<number> {
  const now = new Date()
  if (params.all) {
    const rows = await db
      .update(notifications)
      .set({ readAt: now })
      .where(and(eq(notifications.userId, params.userId), isNull(notifications.readAt)))
      .returning({ id: notifications.id })
    return rows.length
  }
  if (!params.ids?.length) return 0
  const rows = await db
    .update(notifications)
    .set({ readAt: now })
    .where(and(
      eq(notifications.userId, params.userId),
      inArray(notifications.id, params.ids),
      isNull(notifications.readAt),
    ))
    .returning({ id: notifications.id })
  return rows.length
}

export async function listPrefs(userId: string): Promise<NotificationPreferenceRow[]> {
  return db
    .select()
    .from(notificationPreferences)
    .where(eq(notificationPreferences.userId, userId))
}

export async function upsertPrefs(
  userId: string,
  items: Array<{ type: NotificationPreferenceRow['type']; enabled: boolean }>,
): Promise<NotificationPreferenceRow[]> {
  const now = new Date()
  const rows: NotificationPreferenceRow[] = []
  for (const item of items) {
    const existing = await db
      .select()
      .from(notificationPreferences)
      .where(and(
        eq(notificationPreferences.userId, userId),
        eq(notificationPreferences.type, item.type),
      ))
      .limit(1)
    if (existing[0]) {
      const updated = await db
        .update(notificationPreferences)
        .set({ enabled: item.enabled, updatedAt: now })
        .where(eq(notificationPreferences.id, existing[0].id))
        .returning()
      rows.push(updated[0]!)
    }
    else {
      const created = await db
        .insert(notificationPreferences)
        .values({
          userId,
          type: item.type,
          enabled: item.enabled,
          createdAt: now,
          updatedAt: now,
        })
        .returning()
      rows.push(created[0]!)
    }
  }
  return rows
}

export async function insertMany(rows: NotificationInsert[]): Promise<NotificationRow[]> {
  if (rows.length === 0) return []
  return db.insert(notifications).values(rows).returning()
}

export async function isTypeEnabled(userId: string, type: NotificationRow['type']): Promise<boolean> {
  const rows = await db
    .select({ enabled: notificationPreferences.enabled })
    .from(notificationPreferences)
    .where(and(
      eq(notificationPreferences.userId, userId),
      eq(notificationPreferences.type, type),
    ))
    .limit(1)
  if (!rows[0]) return true
  return rows[0].enabled
}

export async function listDisabledTypes(userIds: string[], type: NotificationRow['type']): Promise<Set<string>> {
  if (userIds.length === 0) return new Set()
  const rows = await db
    .select({
      userId: notificationPreferences.userId,
      enabled: notificationPreferences.enabled,
    })
    .from(notificationPreferences)
    .where(and(
      inArray(notificationPreferences.userId, userIds),
      eq(notificationPreferences.type, type),
      eq(notificationPreferences.enabled, false),
    ))
  return new Set(rows.map(r => r.userId))
}
