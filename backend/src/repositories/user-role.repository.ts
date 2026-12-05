import { and, count, desc, eq, ilike, inArray } from 'drizzle-orm'
import { db } from '../db/client.js'
import { userRoles, users, type UserRoleInsert, type UserRoleRow } from '../db/schema.js'
import { buildOrderBy } from '../utils/sort.js'

export type ListUserRolesRepoPayload = {
  page: number
  limit: number
  search?: string
  sort?: string
}

export async function listUserRoles(
  payload: ListUserRolesRepoPayload,
): Promise<{ rows: UserRoleRow[]; total: number }> {
  const conditions = []
  if (payload.search) conditions.push(ilike(userRoles.name, `%${payload.search}%`))
  const where = conditions.length ? and(...conditions) : undefined

  const [{ value: total }] = await db.select({ value: count() }).from(userRoles).where(where)
  const orderBy = buildOrderBy(
    payload.sort,
    {
      name: userRoles.name,
      createdAt: userRoles.createdAt,
      updatedAt: userRoles.updatedAt,
    },
    desc(userRoles.createdAt),
  )
  const rows = await db
    .select()
    .from(userRoles)
    .where(where)
    .orderBy(...orderBy)
    .limit(payload.limit)
    .offset((payload.page - 1) * payload.limit)

  return { rows, total: Number(total) }
}

export async function findUserRoleById(id: string): Promise<UserRoleRow | undefined> {
  const rows = await db.select().from(userRoles).where(eq(userRoles.id, id)).limit(1)
  return rows[0]
}

export async function findUserRoleByName(name: string): Promise<UserRoleRow | undefined> {
  const rows = await db.select().from(userRoles).where(eq(userRoles.name, name)).limit(1)
  return rows[0]
}

export async function createUserRole(data: UserRoleInsert): Promise<UserRoleRow> {
  const rows = await db.insert(userRoles).values(data).returning()
  return rows[0]!
}

export async function updateUserRole(
  id: string,
  data: Partial<Pick<UserRoleRow, 'name' | 'permissions' | 'active' | 'updatedAt'>>,
): Promise<UserRoleRow | undefined> {
  const rows = await db.update(userRoles).set(data).where(eq(userRoles.id, id)).returning()
  return rows[0]
}

export async function removeUserRoles(ids: string[]): Promise<UserRoleRow[]> {
  return db.delete(userRoles).where(inArray(userRoles.id, ids)).returning()
}

export async function countUsersWithRole(roleId: string): Promise<number> {
  const [{ value }] = await db
    .select({ value: count() })
    .from(users)
    .where(eq(users.roleId, roleId))
  return Number(value)
}
