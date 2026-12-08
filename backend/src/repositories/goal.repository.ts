import { and, count, desc, eq, gte, inArray, isNull, lte, sql } from 'drizzle-orm'
import { db } from '../db/client.js'
import {
  gaPageMetrics,
  gaPropertyDaily,
  goals,
  gscPageMetrics,
  gscPropertyDaily,
  links,
  projects,
  sitePages,
  textDocumentRevisions,
  textDocuments,
  type GoalInsert,
  type GoalRow,
} from '../db/schema.js'
import { buildOrderBy } from '../utils/sort.js'

export async function listGoals(payload: {
  all?: boolean
  projectIds?: string[]
  projectId?: string
  sitePageId?: string
  kind?: GoalRow['kind']
  scopeType?: GoalRow['scopeType']
  page: number
  limit: number
  sort?: string
}): Promise<{ rows: GoalRow[]; total: number }> {
  const conditions: ReturnType<typeof eq>[] = []
  if (!payload.all) {
    if (!payload.projectIds?.length) return { rows: [], total: 0 }
    conditions.push(inArray(projects.id, payload.projectIds))
  }
  if (payload.projectId) conditions.push(eq(goals.projectId, payload.projectId))
  if (payload.kind) conditions.push(eq(goals.kind, payload.kind))
  if (payload.scopeType) conditions.push(eq(goals.scopeType, payload.scopeType))
  if (payload.sitePageId) {
    conditions.push(eq(goals.scopeType, 'site_page'))
    conditions.push(eq(goals.scopeId, payload.sitePageId))
  }
  const where = and(...conditions)

  const [{ value: total }] = await db
    .select({ value: count() })
    .from(goals)
    .innerJoin(projects, eq(goals.projectId, projects.id))
    .where(where)

  const orderBy = buildOrderBy(
    payload.sort,
    {
      createdAt: goals.createdAt,
      updatedAt: goals.updatedAt,
      targetValue: goals.targetValue,
    },
    desc(goals.createdAt),
  )

  const rows = await db
    .select({
      id: goals.id,
      projectId: goals.projectId,
      createdBy: goals.createdBy,
      kind: goals.kind,
      metric: goals.metric,
      scopeType: goals.scopeType,
      scopeId: goals.scopeId,
      targetValue: goals.targetValue,
      baselineValue: goals.baselineValue,
      periodStart: goals.periodStart,
      periodEnd: goals.periodEnd,
      title: goals.title,
      achievedAt: goals.achievedAt,
      createdAt: goals.createdAt,
      updatedAt: goals.updatedAt,
    })
    .from(goals)
    .innerJoin(projects, eq(goals.projectId, projects.id))
    .where(where)
    .orderBy(...orderBy)
    .limit(payload.limit)
    .offset((payload.page - 1) * payload.limit)

  return { rows, total: Number(total) }
}

export async function listForProgress(payload: {
  projectId: string
  sitePageId?: string
  kind?: GoalRow['kind']
  scopeType?: GoalRow['scopeType']
}): Promise<GoalRow[]> {
  const conditions = [eq(goals.projectId, payload.projectId)]
  if (payload.kind) conditions.push(eq(goals.kind, payload.kind))
  if (payload.sitePageId) {
    conditions.push(eq(goals.scopeType, 'site_page'))
    conditions.push(eq(goals.scopeId, payload.sitePageId))
  }
  else if (payload.scopeType) {
    conditions.push(eq(goals.scopeType, payload.scopeType))
  }
  else {
    conditions.push(eq(goals.scopeType, 'project'))
  }
  return db
    .select()
    .from(goals)
    .where(and(...conditions))
    .orderBy(desc(goals.createdAt))
}

export async function findSitePagesByIds(ids: string[]) {
  if (ids.length === 0) return []
  return db
    .select({
      id: sitePages.id,
      path: sitePages.path,
      url: sitePages.url,
    })
    .from(sitePages)
    .where(inArray(sitePages.id, ids))
}

export async function listOpenMonthly(): Promise<GoalRow[]> {
  return db
    .select()
    .from(goals)
    .where(and(eq(goals.kind, 'monthly'), isNull(goals.achievedAt)))
}

export async function findById(id: string): Promise<GoalRow | undefined> {
  const rows = await db.select().from(goals).where(eq(goals.id, id)).limit(1)
  return rows[0]
}

export async function findByIds(ids: string[]): Promise<GoalRow[]> {
  if (ids.length === 0) return []
  return db.select().from(goals).where(inArray(goals.id, ids))
}

export async function create(data: GoalInsert): Promise<GoalRow> {
  const rows = await db.insert(goals).values(data).returning()
  return rows[0]!
}

export async function update(
  id: string,
  data: Partial<
    Pick<
      GoalRow,
      | 'targetValue'
      | 'baselineValue'
      | 'periodStart'
      | 'periodEnd'
      | 'title'
      | 'achievedAt'
      | 'updatedAt'
    >
  >,
): Promise<GoalRow | undefined> {
  const rows = await db.update(goals).set(data).where(eq(goals.id, id)).returning()
  return rows[0]
}

export async function removeMany(ids: string[]): Promise<GoalRow[]> {
  return db.delete(goals).where(inArray(goals.id, ids)).returning()
}

export async function countLiveLinks(projectId: string): Promise<number> {
  const [row] = await db
    .select({ value: count() })
    .from(links)
    .where(and(eq(links.projectId, projectId), eq(links.status, 'ok')))
  return Number(row?.value ?? 0)
}

export async function countPurchasedLinks(projectId: string, start: Date, end: Date): Promise<number> {
  const [row] = await db
    .select({ value: count() })
    .from(links)
    .where(and(
      eq(links.projectId, projectId),
      gte(links.createdAt, start),
      lte(links.createdAt, end),
    ))
  return Number(row?.value ?? 0)
}

export async function countTextsPublished(projectId: string, start: Date, end: Date): Promise<number> {
  const revisionRows = await db
    .selectDistinct({ documentId: textDocumentRevisions.documentId })
    .from(textDocumentRevisions)
    .innerJoin(textDocuments, eq(textDocumentRevisions.documentId, textDocuments.id))
    .where(and(
      eq(textDocuments.projectId, projectId),
      eq(textDocumentRevisions.status, 'done'),
      gte(textDocumentRevisions.createdAt, start),
      lte(textDocumentRevisions.createdAt, end),
    ))
  if (revisionRows.length > 0) return revisionRows.length

  const [row] = await db
    .select({ value: count() })
    .from(textDocuments)
    .where(and(
      eq(textDocuments.projectId, projectId),
      eq(textDocuments.status, 'done'),
      gte(textDocuments.updatedAt, start),
      lte(textDocuments.updatedAt, end),
    ))
  return Number(row?.value ?? 0)
}

export async function sumGscClicks(projectId: string, startDate: string, endDate: string): Promise<number> {
  const [row] = await db
    .select({ value: sql<number>`coalesce(sum(${gscPropertyDaily.clicks}), 0)` })
    .from(gscPropertyDaily)
    .where(and(
      eq(gscPropertyDaily.projectId, projectId),
      gte(gscPropertyDaily.date, startDate),
      lte(gscPropertyDaily.date, endDate),
    ))
  return Number(row?.value ?? 0)
}

export async function sumGaSessions(projectId: string, startDate: string, endDate: string): Promise<number> {
  const [row] = await db
    .select({ value: sql<number>`coalesce(sum(${gaPropertyDaily.sessions}), 0)` })
    .from(gaPropertyDaily)
    .where(and(
      eq(gaPropertyDaily.projectId, projectId),
      gte(gaPropertyDaily.date, startDate),
      lte(gaPropertyDaily.date, endDate),
    ))
  return Number(row?.value ?? 0)
}

export async function findSitePage(id: string) {
  const rows = await db.select().from(sitePages).where(eq(sitePages.id, id)).limit(1)
  return rows[0]
}

export async function findPageGscMetrics(payload: {
  projectId: string
  period: string
  pageUrls: string[]
}) {
  if (payload.pageUrls.length === 0) return undefined
  const rows = await db
    .select()
    .from(gscPageMetrics)
    .where(and(
      eq(gscPageMetrics.projectId, payload.projectId),
      eq(gscPageMetrics.period, payload.period),
      inArray(gscPageMetrics.pageUrl, payload.pageUrls),
    ))
    .limit(1)
  return rows[0]
}

export async function findPageGaMetrics(payload: {
  projectId: string
  period: string
  pagePaths: string[]
}) {
  if (payload.pagePaths.length === 0) return undefined
  const rows = await db
    .select()
    .from(gaPageMetrics)
    .where(and(
      eq(gaPageMetrics.projectId, payload.projectId),
      eq(gaPageMetrics.period, payload.period),
      inArray(gaPageMetrics.pagePath, payload.pagePaths),
    ))
    .limit(1)
  return rows[0]
}
