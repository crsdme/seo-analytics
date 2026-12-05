import { and, count, desc, eq, ilike, inArray, or } from 'drizzle-orm'
import { db } from '../db/client.js'
import {
  userRoles,
  users,
  type UserInsert,
  type UserRow,
} from '../db/schema.js'
import { buildOrderBy } from '../utils/sort.js'

/** User row joined with role permissions (for auth). */
export type UserAuthRow = UserRow & {
  permissions: string[]
  roleName: string | null
  roleActive: boolean | null
}

export type UserListRow = UserRow & {
  roleName: string | null
}

export type ListUsersRepoPayload = {
  page: number
  limit: number
  search?: string
  roleId?: string
  sort?: string
}

export async function findUserByLogin(login: string): Promise<UserAuthRow | undefined> {
  const rows = await db
    .select({
      id: users.id,
      login: users.login,
      passwordHash: users.passwordHash,
      name: users.name,
      roleId: users.roleId,
      active: users.active,
      createdAt: users.createdAt,
      updatedAt: users.updatedAt,
      permissions: userRoles.permissions,
      roleName: userRoles.name,
      roleActive: userRoles.active,
    })
    .from(users)
    .innerJoin(userRoles, eq(users.roleId, userRoles.id))
    .where(eq(users.login, login.toLowerCase()))
    .limit(1)
  return rows[0]
}

export async function findUserById(id: string): Promise<UserAuthRow | undefined> {
  const rows = await db
    .select({
      id: users.id,
      login: users.login,
      passwordHash: users.passwordHash,
      name: users.name,
      roleId: users.roleId,
      active: users.active,
      createdAt: users.createdAt,
      updatedAt: users.updatedAt,
      permissions: userRoles.permissions,
      roleName: userRoles.name,
      roleActive: userRoles.active,
    })
    .from(users)
    .innerJoin(userRoles, eq(users.roleId, userRoles.id))
    .where(eq(users.id, id))
    .limit(1)
  return rows[0]
}

export async function findUserRowById(id: string): Promise<UserListRow | undefined> {
  const rows = await db
    .select({
      id: users.id,
      login: users.login,
      passwordHash: users.passwordHash,
      name: users.name,
      roleId: users.roleId,
      active: users.active,
      createdAt: users.createdAt,
      updatedAt: users.updatedAt,
      roleName: userRoles.name,
    })
    .from(users)
    .leftJoin(userRoles, eq(users.roleId, userRoles.id))
    .where(eq(users.id, id))
    .limit(1)
  return rows[0]
}

export async function listUsers(
  payload: ListUsersRepoPayload,
): Promise<{ rows: UserListRow[]; total: number }> {
  const conditions = []
  if (payload.search) {
    conditions.push(
      or(
        ilike(users.name, `%${payload.search}%`),
        ilike(users.login, `%${payload.search}%`),
      )!,
    )
  }
  if (payload.roleId) conditions.push(eq(users.roleId, payload.roleId))
  const where = conditions.length ? and(...conditions) : undefined

  const [{ value: total }] = await db.select({ value: count() }).from(users).where(where)
  const orderBy = buildOrderBy(
    payload.sort,
    {
      name: users.name,
      login: users.login,
      createdAt: users.createdAt,
      updatedAt: users.updatedAt,
    },
    desc(users.createdAt),
  )

  const rows = await db
    .select({
      id: users.id,
      login: users.login,
      passwordHash: users.passwordHash,
      name: users.name,
      roleId: users.roleId,
      active: users.active,
      createdAt: users.createdAt,
      updatedAt: users.updatedAt,
      roleName: userRoles.name,
    })
    .from(users)
    .leftJoin(userRoles, eq(users.roleId, userRoles.id))
    .where(where)
    .orderBy(...orderBy)
    .limit(payload.limit)
    .offset((payload.page - 1) * payload.limit)

  return { rows, total: Number(total) }
}

export async function createUser(data: UserInsert): Promise<UserRow> {
  const rows = await db.insert(users).values(data).returning()
  return rows[0]!
}

export async function updateUser(
  id: string,
  data: Partial<Pick<UserRow, 'name' | 'login' | 'passwordHash' | 'roleId' | 'active' | 'updatedAt'>>,
): Promise<UserRow | undefined> {
  const rows = await db.update(users).set(data).where(eq(users.id, id)).returning()
  return rows[0]
}

export async function removeUsers(ids: string[]): Promise<UserRow[]> {
  return db.delete(users).where(inArray(users.id, ids)).returning()
}

export async function countUsers(): Promise<number> {
  const [{ value }] = await db.select({ value: count() }).from(users)
  return Number(value)
}
