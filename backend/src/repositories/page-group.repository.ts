import { and, count, desc, eq, ilike, inArray } from 'drizzle-orm'
import { db } from '../db/client.js'
import {
  pageGroups,
  projects,
  type PageGroupInsert,
  type PageGroupRow,
} from '../db/schema.js'
import { buildOrderBy } from '../utils/sort.js'

export type PageGroupListRow = PageGroupRow & {
  projectName: string | null
}

export async function listGroups(payload: {
  all?: boolean
  projectIds?: string[]
  projectId?: string
  page: number
  limit: number
  search?: string
  sort?: string
}): Promise<{ rows: PageGroupListRow[]; total: number }> {
  const conditions: ReturnType<typeof eq>[] = []
  if (!payload.all) {
    if (!payload.projectIds?.length) return { rows: [], total: 0 }
    conditions.push(inArray(projects.id, payload.projectIds))
  }
  if (payload.projectId) conditions.push(eq(pageGroups.projectId, payload.projectId))
  if (payload.search) conditions.push(ilike(pageGroups.name, `%${payload.search}%`))
  const where = and(...conditions)

  const [{ value: total }] = await db
    .select({ value: count() })
    .from(pageGroups)
    .innerJoin(projects, eq(pageGroups.projectId, projects.id))
    .where(where)

  const orderBy = buildOrderBy(
    payload.sort,
    {
      name: pageGroups.name,
      createdAt: pageGroups.createdAt,
      updatedAt: pageGroups.updatedAt,
    },
    desc(pageGroups.createdAt),
  )

  const rows = await db
    .select({
      id: pageGroups.id,
      projectId: pageGroups.projectId,
      name: pageGroups.name,
      color: pageGroups.color,
      createdAt: pageGroups.createdAt,
      updatedAt: pageGroups.updatedAt,
      projectName: projects.name,
    })
    .from(pageGroups)
    .innerJoin(projects, eq(pageGroups.projectId, projects.id))
    .where(where)
    .orderBy(...orderBy)
    .limit(payload.limit)
    .offset((payload.page - 1) * payload.limit)

  return { rows, total: Number(total) }
}

export async function findById(id: string): Promise<PageGroupRow | undefined> {
  const rows = await db.select().from(pageGroups).where(eq(pageGroups.id, id)).limit(1)
  return rows[0]
}

export async function findByIds(ids: string[]): Promise<PageGroupRow[]> {
  if (ids.length === 0) return []
  return db.select().from(pageGroups).where(inArray(pageGroups.id, ids))
}

export async function listByProject(projectId: string): Promise<PageGroupRow[]> {
  return db.select().from(pageGroups).where(eq(pageGroups.projectId, projectId))
}

export async function create(data: PageGroupInsert): Promise<PageGroupRow> {
  const rows = await db.insert(pageGroups).values(data).returning()
  return rows[0]!
}

export async function update(
  id: string,
  data: Partial<Pick<PageGroupRow, 'name' | 'color' | 'updatedAt'>>,
): Promise<PageGroupRow | undefined> {
  const rows = await db
    .update(pageGroups)
    .set(data)
    .where(eq(pageGroups.id, id))
    .returning()
  return rows[0]
}

export async function removeMany(ids: string[]): Promise<PageGroupRow[]> {
  return db.delete(pageGroups).where(inArray(pageGroups.id, ids)).returning()
}
