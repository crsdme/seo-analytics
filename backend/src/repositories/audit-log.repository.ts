import { and, count, desc, eq, ilike, or, sql } from 'drizzle-orm'
import { db } from '../db/client.js'
import { auditLogs, users, type AuditLogInsert, type AuditLogRow } from '../db/schema.js'
import { buildOrderBy } from '../utils/sort.js'

export type ListAuditLogsRepoPayload = {
  page: number
  limit: number
  resourceType?: string
  resourceId?: string
  action?: string
  search?: string
  sort?: string
}

export type AuditLogListRow = AuditLogRow & {
  createdByName: string | null
}

export async function listAuditLogs(
  payload: ListAuditLogsRepoPayload,
): Promise<{ rows: AuditLogListRow[]; total: number }> {
  const conditions = []
  if (payload.resourceType) conditions.push(eq(auditLogs.resourceType, payload.resourceType))
  if (payload.resourceId) conditions.push(eq(auditLogs.resourceId, payload.resourceId))
  if (payload.action) conditions.push(eq(auditLogs.action, payload.action))
  if (payload.search) {
    conditions.push(or(
      ilike(auditLogs.resourceType, `%${payload.search}%`),
      ilike(auditLogs.action, `%${payload.search}%`),
      sql`${auditLogs.resourceId}::text ILIKE ${`%${payload.search}%`}`,
    ))
  }
  const where = conditions.length ? and(...conditions) : undefined

  const [{ value: total }] = await db.select({ value: count() }).from(auditLogs).where(where)
  const orderBy = buildOrderBy(
    payload.sort,
    {
      resourceType: auditLogs.resourceType,
      action: auditLogs.action,
      createdAt: auditLogs.createdAt,
      updatedAt: auditLogs.updatedAt,
    },
    desc(auditLogs.createdAt),
  )

  const rows = await db
    .select({
      id: auditLogs.id,
      resourceType: auditLogs.resourceType,
      resourceId: auditLogs.resourceId,
      action: auditLogs.action,
      changes: auditLogs.changes,
      createdBy: auditLogs.createdBy,
      createdAt: auditLogs.createdAt,
      updatedAt: auditLogs.updatedAt,
      createdByName: users.name,
    })
    .from(auditLogs)
    .leftJoin(users, eq(auditLogs.createdBy, users.id))
    .where(where)
    .orderBy(...orderBy)
    .limit(payload.limit)
    .offset((payload.page - 1) * payload.limit)

  return { rows, total: Number(total) }
}

export async function createAuditLog(data: AuditLogInsert): Promise<AuditLogRow> {
  const rows = await db.insert(auditLogs).values(data).returning()
  return rows[0]!
}
