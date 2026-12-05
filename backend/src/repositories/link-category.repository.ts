import { and, count, desc, eq, ilike, inArray } from 'drizzle-orm'
import { db } from '../db/client.js'
import {
  linkCategories,
  projects,
  type LinkCategoryInsert,
  type LinkCategoryRow,
} from '../db/schema.js'
import { buildOrderBy } from '../utils/sort.js'

export type LinkCategoryListRow = LinkCategoryRow & {
  projectName: string | null
}

export async function listCategories(payload: {
  all?: boolean
  projectIds?: string[]
  projectId?: string
  page: number
  limit: number
  search?: string
  sort?: string
}): Promise<{ rows: LinkCategoryListRow[]; total: number }> {
  const conditions: ReturnType<typeof eq>[] = []
  if (!payload.all) {
    if (!payload.projectIds?.length) return { rows: [], total: 0 }
    conditions.push(inArray(projects.id, payload.projectIds))
  }
  if (payload.projectId) conditions.push(eq(linkCategories.projectId, payload.projectId))
  if (payload.search) conditions.push(ilike(linkCategories.name, `%${payload.search}%`))
  const where = and(...conditions)

  const [{ value: total }] = await db
    .select({ value: count() })
    .from(linkCategories)
    .innerJoin(projects, eq(linkCategories.projectId, projects.id))
    .where(where)

  const orderBy = buildOrderBy(
    payload.sort,
    {
      name: linkCategories.name,
      createdAt: linkCategories.createdAt,
      updatedAt: linkCategories.updatedAt,
    },
    desc(linkCategories.createdAt),
  )

  const rows = await db
    .select({
      id: linkCategories.id,
      projectId: linkCategories.projectId,
      name: linkCategories.name,
      color: linkCategories.color,
      createdAt: linkCategories.createdAt,
      updatedAt: linkCategories.updatedAt,
      projectName: projects.name,
    })
    .from(linkCategories)
    .innerJoin(projects, eq(linkCategories.projectId, projects.id))
    .where(where)
    .orderBy(...orderBy)
    .limit(payload.limit)
    .offset((payload.page - 1) * payload.limit)

  return { rows, total: Number(total) }
}

export async function findById(id: string): Promise<LinkCategoryRow | undefined> {
  const rows = await db.select().from(linkCategories).where(eq(linkCategories.id, id)).limit(1)
  return rows[0]
}

export async function listByProject(projectId: string): Promise<LinkCategoryRow[]> {
  return db.select().from(linkCategories).where(eq(linkCategories.projectId, projectId))
}

export async function listAllByOwner(ownerId: string): Promise<LinkCategoryRow[]> {
  return listAllForAccess({ projectIds: (
    await db.select({ id: projects.id }).from(projects).where(eq(projects.ownerId, ownerId))
  ).map(r => r.id) })
}

export async function listAllForAccess(access: {
  all?: boolean
  projectIds?: string[]
}): Promise<LinkCategoryRow[]> {
  if (!access.all && !access.projectIds?.length) return []
  const conditions: ReturnType<typeof eq>[] = []
  if (!access.all) conditions.push(inArray(projects.id, access.projectIds!))
  return db
    .select({
      id: linkCategories.id,
      projectId: linkCategories.projectId,
      name: linkCategories.name,
      color: linkCategories.color,
      createdAt: linkCategories.createdAt,
      updatedAt: linkCategories.updatedAt,
    })
    .from(linkCategories)
    .innerJoin(projects, eq(linkCategories.projectId, projects.id))
    .where(conditions.length ? and(...conditions) : undefined)
}

export async function findByIds(ids: string[]): Promise<LinkCategoryRow[]> {
  if (ids.length === 0) return []
  return db.select().from(linkCategories).where(inArray(linkCategories.id, ids))
}

export async function create(data: LinkCategoryInsert): Promise<LinkCategoryRow> {
  const rows = await db.insert(linkCategories).values(data).returning()
  return rows[0]!
}

export async function update(
  id: string,
  data: Partial<Pick<LinkCategoryRow, 'name' | 'color' | 'updatedAt'>>,
): Promise<LinkCategoryRow | undefined> {
  const rows = await db.update(linkCategories).set(data).where(eq(linkCategories.id, id)).returning()
  return rows[0]
}

export async function removeMany(ids: string[]): Promise<LinkCategoryRow[]> {
  return db.delete(linkCategories).where(inArray(linkCategories.id, ids)).returning()
}
