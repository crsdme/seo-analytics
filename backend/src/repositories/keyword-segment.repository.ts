import { and, count, desc, eq, ilike, inArray } from 'drizzle-orm'
import { db } from '../db/client.js'
import {
  keywordSegments,
  projects,
  type KeywordSegmentInsert,
  type KeywordSegmentRow,
} from '../db/schema.js'
import { buildOrderBy } from '../utils/sort.js'

export type KeywordSegmentListRow = KeywordSegmentRow & {
  projectName: string | null
}

export async function listSegments(payload: {
  all?: boolean
  projectIds?: string[]
  projectId?: string
  page: number
  limit: number
  search?: string
  sort?: string
}): Promise<{ rows: KeywordSegmentListRow[]; total: number }> {
  const conditions: ReturnType<typeof eq>[] = []
  if (!payload.all) {
    if (!payload.projectIds?.length) return { rows: [], total: 0 }
    conditions.push(inArray(projects.id, payload.projectIds))
  }
  if (payload.projectId) conditions.push(eq(keywordSegments.projectId, payload.projectId))
  if (payload.search) conditions.push(ilike(keywordSegments.name, `%${payload.search}%`))
  const where = and(...conditions)

  const [{ value: total }] = await db
    .select({ value: count() })
    .from(keywordSegments)
    .innerJoin(projects, eq(keywordSegments.projectId, projects.id))
    .where(where)

  const orderBy = buildOrderBy(
    payload.sort,
    {
      name: keywordSegments.name,
      createdAt: keywordSegments.createdAt,
      updatedAt: keywordSegments.updatedAt,
    },
    desc(keywordSegments.createdAt),
  )

  const rows = await db
    .select({
      id: keywordSegments.id,
      projectId: keywordSegments.projectId,
      name: keywordSegments.name,
      color: keywordSegments.color,
      createdAt: keywordSegments.createdAt,
      updatedAt: keywordSegments.updatedAt,
      projectName: projects.name,
    })
    .from(keywordSegments)
    .innerJoin(projects, eq(keywordSegments.projectId, projects.id))
    .where(where)
    .orderBy(...orderBy)
    .limit(payload.limit)
    .offset((payload.page - 1) * payload.limit)

  return { rows, total: Number(total) }
}

export async function findById(id: string): Promise<KeywordSegmentRow | undefined> {
  const rows = await db.select().from(keywordSegments).where(eq(keywordSegments.id, id)).limit(1)
  return rows[0]
}

export async function findByIds(ids: string[]): Promise<KeywordSegmentRow[]> {
  if (ids.length === 0) return []
  return db.select().from(keywordSegments).where(inArray(keywordSegments.id, ids))
}

export async function listByProject(projectId: string): Promise<KeywordSegmentRow[]> {
  return db.select().from(keywordSegments).where(eq(keywordSegments.projectId, projectId))
}

export async function listAllByOwner(ownerId: string): Promise<KeywordSegmentRow[]> {
  return listAllForAccess({
    projectIds: (
      await db.select({ id: projects.id }).from(projects).where(eq(projects.ownerId, ownerId))
    ).map(r => r.id),
  })
}

export async function listAllForAccess(access: {
  all?: boolean
  projectIds?: string[]
}): Promise<KeywordSegmentRow[]> {
  if (!access.all && !access.projectIds?.length) return []
  const conditions: ReturnType<typeof eq>[] = []
  if (!access.all) conditions.push(inArray(projects.id, access.projectIds!))
  return db
    .select({
      id: keywordSegments.id,
      projectId: keywordSegments.projectId,
      name: keywordSegments.name,
      color: keywordSegments.color,
      createdAt: keywordSegments.createdAt,
      updatedAt: keywordSegments.updatedAt,
    })
    .from(keywordSegments)
    .innerJoin(projects, eq(keywordSegments.projectId, projects.id))
    .where(conditions.length ? and(...conditions) : undefined)
}

export async function findByProjectAndName(
  projectId: string,
  name: string,
): Promise<KeywordSegmentRow | undefined> {
  const rows = await db
    .select()
    .from(keywordSegments)
    .where(and(
      eq(keywordSegments.projectId, projectId),
      ilike(keywordSegments.name, name.trim()),
    ))
    .limit(1)
  return rows[0]
}

export async function create(data: KeywordSegmentInsert): Promise<KeywordSegmentRow> {
  const rows = await db.insert(keywordSegments).values(data).returning()
  return rows[0]!
}

export async function update(
  id: string,
  data: Partial<Pick<KeywordSegmentRow, 'name' | 'color' | 'updatedAt'>>,
): Promise<KeywordSegmentRow | undefined> {
  const rows = await db
    .update(keywordSegments)
    .set(data)
    .where(eq(keywordSegments.id, id))
    .returning()
  return rows[0]
}

export async function removeMany(ids: string[]): Promise<KeywordSegmentRow[]> {
  return db.delete(keywordSegments).where(inArray(keywordSegments.id, ids)).returning()
}

export async function upsertByName(data: {
  projectId: string
  name: string
  color?: string
}): Promise<KeywordSegmentRow> {
  const name = data.name.trim()
  const existing = await findByProjectAndName(data.projectId, name)
  if (existing) return existing
  return create({
    projectId: data.projectId,
    name,
    color: data.color ?? '#64748b',
  })
}
