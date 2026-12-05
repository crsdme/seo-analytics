import { and, asc, eq, inArray } from 'drizzle-orm'
import { db } from '../db/client.js'
import {
  indexCheckItems,
  indexCheckJobs,
  type IndexCheckItemInsert,
  type IndexCheckItemRow,
  type IndexCheckJobInsert,
  type IndexCheckJobRow,
} from '../db/schema.js'

export async function createJob(data: IndexCheckJobInsert): Promise<IndexCheckJobRow> {
  const rows = await db.insert(indexCheckJobs).values(data).returning()
  return rows[0]!
}

export async function createItems(data: IndexCheckItemInsert[]): Promise<IndexCheckItemRow[]> {
  if (data.length === 0) return []
  return db.insert(indexCheckItems).values(data).returning()
}

export async function findJobById(id: string): Promise<IndexCheckJobRow | undefined> {
  const rows = await db.select().from(indexCheckJobs).where(eq(indexCheckJobs.id, id)).limit(1)
  return rows[0]
}

export async function listItemsByJobId(jobId: string): Promise<IndexCheckItemRow[]> {
  return db
    .select()
    .from(indexCheckItems)
    .where(eq(indexCheckItems.jobId, jobId))
    .orderBy(asc(indexCheckItems.position), asc(indexCheckItems.createdAt))
}

export async function listPendingItemIds(jobId: string): Promise<string[]> {
  const rows = await db
    .select({ id: indexCheckItems.id })
    .from(indexCheckItems)
    .where(and(eq(indexCheckItems.jobId, jobId), eq(indexCheckItems.status, 'pending')))
    .orderBy(asc(indexCheckItems.position))
  return rows.map(r => r.id)
}

export async function updateJob(
  id: string,
  data: Partial<Pick<IndexCheckJobRow, 'status' | 'doneCount' | 'updatedAt'>>,
): Promise<IndexCheckJobRow | undefined> {
  const rows = await db
    .update(indexCheckJobs)
    .set(data)
    .where(eq(indexCheckJobs.id, id))
    .returning()
  return rows[0]
}

export async function resetItemsToPending(ids: string[]): Promise<void> {
  if (ids.length === 0) return
  await db
    .update(indexCheckItems)
    .set({ status: 'pending', updatedAt: new Date() })
    .where(inArray(indexCheckItems.id, ids))
}
