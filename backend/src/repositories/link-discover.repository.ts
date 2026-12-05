import { asc, eq } from 'drizzle-orm'
import { db } from '../db/client.js'
import {
  linkDiscoverItems,
  linkDiscoverJobs,
  type LinkDiscoverItemInsert,
  type LinkDiscoverItemRow,
  type LinkDiscoverJobInsert,
  type LinkDiscoverJobRow,
} from '../db/schema.js'

export async function createJob(
  data: LinkDiscoverJobInsert,
): Promise<LinkDiscoverJobRow> {
  const rows = await db.insert(linkDiscoverJobs).values(data).returning()
  return rows[0]!
}

export async function createItems(
  data: LinkDiscoverItemInsert[],
): Promise<LinkDiscoverItemRow[]> {
  if (data.length === 0) return []
  return db.insert(linkDiscoverItems).values(data).returning()
}

export async function findJobById(id: string): Promise<LinkDiscoverJobRow | undefined> {
  const rows = await db.select().from(linkDiscoverJobs).where(eq(linkDiscoverJobs.id, id)).limit(1)
  return rows[0]
}

export async function listItemsByJobId(jobId: string): Promise<LinkDiscoverItemRow[]> {
  return db
    .select()
    .from(linkDiscoverItems)
    .where(eq(linkDiscoverItems.jobId, jobId))
    .orderBy(asc(linkDiscoverItems.position), asc(linkDiscoverItems.createdAt))
}

export async function updateJob(
  id: string,
  data: Partial<Pick<LinkDiscoverJobRow, 'status' | 'doneCount' | 'updatedAt'>>,
): Promise<LinkDiscoverJobRow | undefined> {
  const rows = await db
    .update(linkDiscoverJobs)
    .set(data)
    .where(eq(linkDiscoverJobs.id, id))
    .returning()
  return rows[0]
}
