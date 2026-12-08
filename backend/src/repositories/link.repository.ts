import { and, count, desc, eq, gte, ilike, inArray, lte, or, sql } from 'drizzle-orm'
import { db } from '../db/client.js'
import {
  linkCategories,
  linkChecks,
  links,
  linkSerpInspections,
  projects,
  type LinkCheckInsert,
  type LinkCheckRow,
  type LinkInsert,
  type LinkRow,
  type LinkSerpInspectionRow,
} from '../db/schema.js'
import { buildOrderBy } from '../utils/sort.js'

export type LinkListRow = LinkRow & {
  categoryName: string | null
  categoryColor: string | null
  projectName: string | null
  projectDomain: string | null
}

export async function listLinks(payload: {
  all?: boolean
  projectIds?: string[]
  projectId?: string
  page: number
  limit: number
  categoryId?: string
  status?: LinkRow['status']
  search?: string
  sort?: string
  ids?: string[]
}): Promise<{ rows: LinkListRow[]; total: number }> {
  const conditions: ReturnType<typeof eq>[] = []
  if (!payload.all) {
    if (!payload.projectIds?.length) return { rows: [], total: 0 }
    conditions.push(inArray(projects.id, payload.projectIds))
  }
  if (payload.projectId) conditions.push(eq(links.projectId, payload.projectId))
  if (payload.categoryId) conditions.push(eq(links.categoryId, payload.categoryId))
  if (payload.status) conditions.push(eq(links.status, payload.status))
  if (payload.ids?.length) conditions.push(inArray(links.id, payload.ids))
  if (payload.search) {
    conditions.push(
      or(
        ilike(links.sourceUrl, `%${payload.search}%`),
        ilike(links.targetUrl, `%${payload.search}%`),
      )!,
    )
  }
  const where = and(...conditions)

  const [{ value: total }] = await db
    .select({ value: count() })
    .from(links)
    .innerJoin(projects, eq(links.projectId, projects.id))
    .where(where)

  const orderBy = buildOrderBy(
    payload.sort,
    {
      sourceUrl: links.sourceUrl,
      targetUrl: links.targetUrl,
      status: links.status,
      projectName: projects.name,
      categoryName: linkCategories.name,
      createdAt: links.createdAt,
      updatedAt: links.updatedAt,
      nextCheckAt: links.nextCheckAt,
      lastCheckedAt: links.lastCheckedAt,
      serpIndexStatus: links.serpIndexStatus,
      gscPosition: links.gscPosition,
      gscClicks: links.gscClicks,
      gscImpressions: links.gscImpressions,
    },
    desc(links.createdAt),
  )

  const rows = await db
    .select({
      id: links.id,
      projectId: links.projectId,
      categoryId: links.categoryId,
      sourceUrl: links.sourceUrl,
      targetUrl: links.targetUrl,
      expectedAnchor: links.expectedAnchor,
      checkInterval: links.checkInterval,
      status: links.status,
      lastCheckedAt: links.lastCheckedAt,
      nextCheckAt: links.nextCheckAt,
      isActive: links.isActive,
      foundRel: links.foundRel,
      isDofollow: links.isDofollow,
      metaRobots: links.metaRobots,
      xRobotsTag: links.xRobotsTag,
      isIndexable: links.isIndexable,
      redirectChain: links.redirectChain,
      gscIndexStatus: links.gscIndexStatus,
      gscCheckedAt: links.gscCheckedAt,
      nextGscCheckAt: links.nextGscCheckAt,
      serpIndexStatus: links.serpIndexStatus,
      serpIndexCheckedAt: links.serpIndexCheckedAt,
      gscClicks: links.gscClicks,
      gscImpressions: links.gscImpressions,
      gscCtr: links.gscCtr,
      gscPosition: links.gscPosition,
      gscPerfSyncedAt: links.gscPerfSyncedAt,
      createdAt: links.createdAt,
      updatedAt: links.updatedAt,
      categoryName: linkCategories.name,
      categoryColor: linkCategories.color,
      projectName: projects.name,
      projectDomain: projects.domain,
    })
    .from(links)
    .innerJoin(projects, eq(links.projectId, projects.id))
    .leftJoin(linkCategories, eq(links.categoryId, linkCategories.id))
    .where(where)
    .orderBy(...orderBy)
    .limit(payload.limit)
    .offset((payload.page - 1) * payload.limit)

  return { rows, total: Number(total) }
}

export async function markChecking(ids: string[]): Promise<void> {
  if (ids.length === 0) return
  await db
    .update(links)
    .set({ status: 'checking', updatedAt: new Date() })
    .where(inArray(links.id, ids))
}

export async function markSerpChecking(ids: string[]): Promise<void> {
  if (ids.length === 0) return
  await db
    .update(links)
    .set({ serpIndexStatus: 'checking', updatedAt: new Date() })
    .where(inArray(links.id, ids))
}

function summaryScopeConditions(payload: {
  all?: boolean
  projectIds?: string[]
  projectId?: string
  since: Date
}): ReturnType<typeof eq>[] | null {
  const conditions: ReturnType<typeof eq>[] = []
  if (!payload.all) {
    if (!payload.projectIds?.length) return null
    conditions.push(inArray(projects.id, payload.projectIds))
  }
  if (payload.projectId) conditions.push(eq(links.projectId, payload.projectId))
  conditions.push(
    or(
      eq(links.status, 'checking'),
      eq(links.status, 'unknown'),
      gte(links.lastCheckedAt, payload.since),
    )!,
  )
  return conditions
}

export async function summarizeByStatus(payload: {
  all?: boolean
  projectIds?: string[]
  projectId?: string
  since: Date
}): Promise<Record<string, number>> {
  const conditions = summaryScopeConditions(payload)
  if (!conditions) return {}

  const rows = await db
    .select({
      status: links.status,
      value: count(),
    })
    .from(links)
    .innerJoin(projects, eq(links.projectId, projects.id))
    .where(and(...conditions))
    .groupBy(links.status)

  const out: Record<string, number> = {}
  for (const row of rows) out[row.status] = Number(row.value)
  return out
}

export async function summarizeHealth(payload: {
  all?: boolean
  projectIds?: string[]
  projectId?: string
  since: Date
}): Promise<{
  dofollow: number
  nofollow: number
  dofollowUnknown: number
  serpFound: number
  serpNotFound: number
  serpOther: number
  byCategory: Array<{
    categoryId: string | null
    name: string | null
    color: string | null
    count: number
  }>
}> {
  const empty = {
    dofollow: 0,
    nofollow: 0,
    dofollowUnknown: 0,
    serpFound: 0,
    serpNotFound: 0,
    serpOther: 0,
    byCategory: [] as Array<{
      categoryId: string | null
      name: string | null
      color: string | null
      count: number
    }>,
  }
  const conditions = summaryScopeConditions(payload)
  if (!conditions) return empty

  const where = and(...conditions)

  const [dofollowRows, serpRows, categoryRows] = await Promise.all([
    db
      .select({
        bucket: sql<string>`case
          when ${links.isDofollow} = true then 'dofollow'
          when ${links.isDofollow} = false then 'nofollow'
          else 'unknown'
        end`.as('bucket'),
        value: count(),
      })
      .from(links)
      .innerJoin(projects, eq(links.projectId, projects.id))
      .where(where)
      .groupBy(sql`case
          when ${links.isDofollow} = true then 'dofollow'
          when ${links.isDofollow} = false then 'nofollow'
          else 'unknown'
        end`),
    db
      .select({
        bucket: sql<string>`case
          when ${links.serpIndexStatus} = 'found' then 'found'
          when ${links.serpIndexStatus} = 'not_found' then 'not_found'
          else 'other'
        end`.as('bucket'),
        value: count(),
      })
      .from(links)
      .innerJoin(projects, eq(links.projectId, projects.id))
      .where(where)
      .groupBy(sql`case
          when ${links.serpIndexStatus} = 'found' then 'found'
          when ${links.serpIndexStatus} = 'not_found' then 'not_found'
          else 'other'
        end`),
    db
      .select({
        categoryId: links.categoryId,
        name: linkCategories.name,
        color: linkCategories.color,
        value: count(),
      })
      .from(links)
      .innerJoin(projects, eq(links.projectId, projects.id))
      .leftJoin(linkCategories, eq(links.categoryId, linkCategories.id))
      .where(where)
      .groupBy(links.categoryId, linkCategories.name, linkCategories.color),
  ])

  const dofollowMap: Record<string, number> = {}
  for (const row of dofollowRows) dofollowMap[row.bucket] = Number(row.value)

  const serpMap: Record<string, number> = {}
  for (const row of serpRows) serpMap[row.bucket] = Number(row.value)

  const byCategory = categoryRows
    .map(row => ({
      categoryId: row.categoryId,
      name: row.name,
      color: row.color,
      count: Number(row.value),
    }))
    .sort((a, b) => b.count - a.count)

  return {
    dofollow: dofollowMap.dofollow ?? 0,
    nofollow: dofollowMap.nofollow ?? 0,
    dofollowUnknown: dofollowMap.unknown ?? 0,
    serpFound: serpMap.found ?? 0,
    serpNotFound: serpMap.not_found ?? 0,
    serpOther: serpMap.other ?? 0,
    byCategory,
  }
}

/** Links whose targetUrl matches any of the SitePage URL variants. */
export async function listByTargetUrlVariants(payload: {
  projectId: string
  urlVariants: string[]
  limit?: number
}): Promise<{ rows: LinkListRow[]; total: number }> {
  if (payload.urlVariants.length === 0) return { rows: [], total: 0 }

  const where = and(
    eq(links.projectId, payload.projectId),
    inArray(links.targetUrl, payload.urlVariants),
  )

  const [{ value: total }] = await db
    .select({ value: count() })
    .from(links)
    .innerJoin(projects, eq(links.projectId, projects.id))
    .where(where)

  const rows = await db
    .select({
      id: links.id,
      projectId: links.projectId,
      categoryId: links.categoryId,
      sourceUrl: links.sourceUrl,
      targetUrl: links.targetUrl,
      expectedAnchor: links.expectedAnchor,
      checkInterval: links.checkInterval,
      status: links.status,
      lastCheckedAt: links.lastCheckedAt,
      nextCheckAt: links.nextCheckAt,
      isActive: links.isActive,
      foundRel: links.foundRel,
      isDofollow: links.isDofollow,
      metaRobots: links.metaRobots,
      xRobotsTag: links.xRobotsTag,
      isIndexable: links.isIndexable,
      redirectChain: links.redirectChain,
      gscIndexStatus: links.gscIndexStatus,
      gscCheckedAt: links.gscCheckedAt,
      nextGscCheckAt: links.nextGscCheckAt,
      serpIndexStatus: links.serpIndexStatus,
      serpIndexCheckedAt: links.serpIndexCheckedAt,
      gscClicks: links.gscClicks,
      gscImpressions: links.gscImpressions,
      gscCtr: links.gscCtr,
      gscPosition: links.gscPosition,
      gscPerfSyncedAt: links.gscPerfSyncedAt,
      createdAt: links.createdAt,
      updatedAt: links.updatedAt,
      categoryName: linkCategories.name,
      categoryColor: linkCategories.color,
      projectName: projects.name,
      projectDomain: projects.domain,
    })
    .from(links)
    .innerJoin(projects, eq(links.projectId, projects.id))
    .leftJoin(linkCategories, eq(links.categoryId, linkCategories.id))
    .where(where)
    .orderBy(desc(links.createdAt))
    .limit(payload.limit ?? 100)

  return { rows, total: Number(total) }
}

export async function findById(id: string): Promise<LinkRow | undefined> {
  const rows = await db.select().from(links).where(eq(links.id, id)).limit(1)
  return rows[0]
}

export async function findByIds(ids: string[]): Promise<LinkRow[]> {
  if (ids.length === 0) return []
  return db.select().from(links).where(inArray(links.id, ids))
}

export async function create(data: LinkInsert): Promise<LinkRow> {
  const rows = await db.insert(links).values(data).returning()
  return rows[0]!
}

export async function update(
  id: string,
  data: Partial<Omit<LinkRow, 'id' | 'createdAt'>>,
): Promise<LinkRow | undefined> {
  const rows = await db.update(links).set(data).where(eq(links.id, id)).returning()
  return rows[0]
}

export async function removeMany(ids: string[]): Promise<LinkRow[]> {
  return db.delete(links).where(inArray(links.id, ids)).returning()
}

export async function listDue(limit = 100): Promise<LinkRow[]> {
  return db
    .select()
    .from(links)
    .where(
      and(
        eq(links.isActive, true),
        sql`${links.checkInterval} <> 'manual'`,
        lte(links.nextCheckAt, new Date()),
      ),
    )
    .limit(limit)
}

export async function createCheck(data: LinkCheckInsert): Promise<LinkCheckRow> {
  const rows = await db.insert(linkChecks).values(data).returning()
  return rows[0]!
}

export async function listChecks(payload: {
  linkId: string
  page: number
  limit: number
}): Promise<{ rows: LinkCheckRow[]; total: number }> {
  const where = eq(linkChecks.linkId, payload.linkId)
  const [{ value: total }] = await db.select({ value: count() }).from(linkChecks).where(where)
  const rows = await db
    .select()
    .from(linkChecks)
    .where(where)
    .orderBy(desc(linkChecks.checkedAt))
    .limit(payload.limit)
    .offset((payload.page - 1) * payload.limit)
  return { rows, total: Number(total) }
}

export async function listSerpInspections(payload: {
  linkId: string
  page: number
  limit: number
}): Promise<{ rows: LinkSerpInspectionRow[]; total: number }> {
  const where = eq(linkSerpInspections.linkId, payload.linkId)
  const [{ value: total }] = await db.select({ value: count() }).from(linkSerpInspections).where(where)
  const rows = await db
    .select()
    .from(linkSerpInspections)
    .where(where)
    .orderBy(desc(linkSerpInspections.inspectedAt))
    .limit(payload.limit)
    .offset((payload.page - 1) * payload.limit)
  return { rows, total: Number(total) }
}
