import { and, desc, eq, inArray, isNull, type SQL } from 'drizzle-orm'
import type { DriveAttachmentEntityType, DriveAttachmentRole } from '@seo/shared'
import { db } from '../db/client.js'
import {
  driveAttachments,
  type DriveAttachmentInsert,
  type DriveAttachmentRow,
} from '../db/schema.js'

export async function listAttachments(payload: {
  projectId: string
  entityType?: DriveAttachmentEntityType
  entityId?: string
  role?: DriveAttachmentRole
}): Promise<DriveAttachmentRow[]> {
  const conditions: SQL[] = [eq(driveAttachments.projectId, payload.projectId)]
  if (payload.entityType) {
    conditions.push(eq(driveAttachments.entityType, payload.entityType))
  }
  if (payload.entityId) conditions.push(eq(driveAttachments.entityId, payload.entityId))
  if (payload.role) {
    conditions.push(eq(driveAttachments.role, payload.role))
  }

  return db
    .select()
    .from(driveAttachments)
    .where(and(...conditions))
    .orderBy(desc(driveAttachments.createdAt))
}

export async function findById(id: string): Promise<DriveAttachmentRow | undefined> {
  const rows = await db.select().from(driveAttachments).where(eq(driveAttachments.id, id)).limit(1)
  return rows[0]
}

export async function findByIds(ids: string[]): Promise<DriveAttachmentRow[]> {
  if (ids.length === 0) return []
  return db.select().from(driveAttachments).where(inArray(driveAttachments.id, ids))
}

export async function findDuplicate(payload: {
  projectId: string
  driveFileId: string
  role: DriveAttachmentRole
  entityType: DriveAttachmentEntityType | null
  entityId: string | null
}): Promise<DriveAttachmentRow | undefined> {
  const conditions: SQL[] = [
    eq(driveAttachments.projectId, payload.projectId),
    eq(driveAttachments.driveFileId, payload.driveFileId),
    eq(driveAttachments.role, payload.role),
  ]
  if (payload.entityType == null) conditions.push(isNull(driveAttachments.entityType))
  else conditions.push(eq(driveAttachments.entityType, payload.entityType))
  if (payload.entityId == null) conditions.push(isNull(driveAttachments.entityId))
  else conditions.push(eq(driveAttachments.entityId, payload.entityId))

  const rows = await db
    .select()
    .from(driveAttachments)
    .where(and(...conditions))
    .limit(1)
  return rows[0]
}

export async function create(data: DriveAttachmentInsert): Promise<DriveAttachmentRow> {
  const rows = await db.insert(driveAttachments).values(data).returning()
  return rows[0]!
}

export async function update(
  id: string,
  patch: Partial<Pick<DriveAttachmentRow, 'driveFileId' | 'mimeType' | 'name' | 'url' | 'role'>>,
): Promise<DriveAttachmentRow | undefined> {
  const rows = await db
    .update(driveAttachments)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(driveAttachments.id, id))
    .returning()
  return rows[0]
}

export async function removeMany(ids: string[]): Promise<DriveAttachmentRow[]> {
  return db.delete(driveAttachments).where(inArray(driveAttachments.id, ids)).returning()
}
