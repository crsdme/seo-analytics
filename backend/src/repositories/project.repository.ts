import { and, count, desc, eq, ilike, inArray } from 'drizzle-orm'
import { db } from '../db/client.js'
import { projects, type ProjectInsert, type ProjectRow } from '../db/schema.js'
import { buildOrderBy } from '../utils/sort.js'

export type ListProjectsRepoPayload = {
  ownerId: string
  page: number
  limit: number
  search?: string
  sort?: string
}

export async function listProjects(payload: ListProjectsRepoPayload): Promise<{ rows: ProjectRow[]; total: number }> {
  const conditions = [eq(projects.ownerId, payload.ownerId)]
  if (payload.search) conditions.push(ilike(projects.name, `%${payload.search}%`))

  const where = and(...conditions)
  const [{ value: total }] = await db.select({ value: count() }).from(projects).where(where)
  const orderBy = buildOrderBy(
    payload.sort,
    {
      name: projects.name,
      domain: projects.domain,
      priority: projects.priority,
      createdAt: projects.createdAt,
      updatedAt: projects.updatedAt,
    },
    desc(projects.priority),
  )
  const rows = await db
    .select()
    .from(projects)
    .where(where)
    .orderBy(...orderBy)
    .limit(payload.limit)
    .offset((payload.page - 1) * payload.limit)

  return { rows, total: Number(total) }
}

export async function findProjectById(id: string): Promise<ProjectRow | undefined> {
  const rows = await db.select().from(projects).where(eq(projects.id, id)).limit(1)
  return rows[0]
}

export async function findProjectByOwnerAndDomain(
  ownerId: string,
  domain: string,
): Promise<ProjectRow | undefined> {
  const rows = await db
    .select()
    .from(projects)
    .where(and(eq(projects.ownerId, ownerId), eq(projects.domain, domain)))
    .limit(1)
  return rows[0]
}

export async function findProjectsByIds(ids: string[]): Promise<ProjectRow[]> {
  if (ids.length === 0) return []
  return db.select().from(projects).where(inArray(projects.id, ids))
}

export async function listAllProjectsByOwner(ownerId: string): Promise<ProjectRow[]> {
  return db
    .select()
    .from(projects)
    .where(eq(projects.ownerId, ownerId))
    .orderBy(desc(projects.priority), desc(projects.createdAt))
}

export async function createProject(data: ProjectInsert): Promise<ProjectRow> {
  const rows = await db.insert(projects).values(data).returning()
  return rows[0]!
}

export async function updateProject(
  id: string,
  data: Partial<Pick<ProjectRow, 'name' | 'domain' | 'priority' | 'gscPropertyUri' | 'gaPropertyId' | 'driveFolderId' | 'contentSelector' | 'masterSheetId' | 'googleConnectionId' | 'updatedAt'>>,
): Promise<ProjectRow | undefined> {
  const rows = await db.update(projects).set(data).where(eq(projects.id, id)).returning()
  return rows[0]
}

export async function removeProjects(ids: string[]): Promise<ProjectRow[]> {
  return db.delete(projects).where(inArray(projects.id, ids)).returning()
}
