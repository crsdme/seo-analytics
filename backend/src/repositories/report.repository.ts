import { count, desc, eq, inArray } from 'drizzle-orm'
import { db } from '../db/client.js'
import { projects, reports, type ReportInsert, type ReportRow } from '../db/schema.js'
import { buildOrderBy } from '../utils/sort.js'

export async function listReports(payload: {
  projectId: string
  page: number
  limit: number
  sort?: string
}): Promise<{ rows: ReportRow[]; total: number }> {
  const where = eq(reports.projectId, payload.projectId)

  const [{ value: total }] = await db
    .select({ value: count() })
    .from(reports)
    .innerJoin(projects, eq(reports.projectId, projects.id))
    .where(where)

  const orderBy = buildOrderBy(
    payload.sort,
    {
      createdAt: reports.createdAt,
      updatedAt: reports.updatedAt,
      readyAt: reports.readyAt,
    },
    desc(reports.createdAt),
  )

  const rows = await db
    .select()
    .from(reports)
    .where(where)
    .orderBy(...orderBy)
    .limit(payload.limit)
    .offset((payload.page - 1) * payload.limit)

  return { rows, total: Number(total) }
}

export async function findById(id: string): Promise<ReportRow | undefined> {
  const rows = await db.select().from(reports).where(eq(reports.id, id)).limit(1)
  return rows[0]
}

export async function findByIds(ids: string[]): Promise<ReportRow[]> {
  if (ids.length === 0) return []
  return db.select().from(reports).where(inArray(reports.id, ids))
}

export async function create(data: ReportInsert): Promise<ReportRow> {
  const rows = await db.insert(reports).values(data).returning()
  return rows[0]!
}

export async function update(
  id: string,
  data: Partial<
    Pick<
      ReportRow,
      | 'status'
      | 'syncError'
      | 'snapshot'
      | 'readyAt'
      | 'title'
      | 'driveFileId'
      | 'driveUrl'
      | 'updatedAt'
    >
  >,
): Promise<ReportRow | undefined> {
  const rows = await db.update(reports).set(data).where(eq(reports.id, id)).returning()
  return rows[0]
}

export async function removeMany(ids: string[]): Promise<ReportRow[]> {
  return db.delete(reports).where(inArray(reports.id, ids)).returning()
}

export async function listSyncing(limit = 20): Promise<ReportRow[]> {
  return db
    .select()
    .from(reports)
    .where(eq(reports.status, 'syncing'))
    .orderBy(desc(reports.createdAt))
    .limit(limit)
}
