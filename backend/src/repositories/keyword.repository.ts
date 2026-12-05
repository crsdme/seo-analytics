import { and, count, desc, eq, exists, ilike, inArray, isNull, notExists, sql } from 'drizzle-orm'
import type { KeywordSegmentRef } from '@seo/shared'
import { db } from '../db/client.js'
import {
  keywordSegmentLinks,
  keywordSegments,
  keywords,
  projects,
  sitePageKeywords,
  type KeywordInsert,
  type KeywordRow,
} from '../db/schema.js'
import { buildOrderBy } from '../utils/sort.js'

export type KeywordListRow = KeywordRow & {
  projectName: string | null
  pageCount: number
  segments: KeywordSegmentRef[]
}

async function attachSegments(rows: KeywordListRow[]): Promise<KeywordListRow[]> {
  if (rows.length === 0) return rows
  const keywordIds = rows.map(r => r.id)
  const links = await db
    .select({
      keywordId: keywordSegmentLinks.keywordId,
      id: keywordSegments.id,
      name: keywordSegments.name,
      color: keywordSegments.color,
    })
    .from(keywordSegmentLinks)
    .innerJoin(keywordSegments, eq(keywordSegmentLinks.segmentId, keywordSegments.id))
    .where(inArray(keywordSegmentLinks.keywordId, keywordIds))
    .orderBy(keywordSegments.name)

  const byKeyword = new Map<string, KeywordSegmentRef[]>()
  for (const link of links) {
    const list = byKeyword.get(link.keywordId) ?? []
    list.push({ id: link.id, name: link.name, color: link.color })
    byKeyword.set(link.keywordId, list)
  }

  return rows.map(row => ({
    ...row,
    segments: byKeyword.get(row.id) ?? [],
  }))
}

export async function listKeywords(payload: {
  all?: boolean
  projectIds?: string[]
  projectId?: string
  page: number
  limit: number
  search?: string
  segmentId?: string
  withoutSegment?: boolean
  locale?: string
  unattached?: boolean
  sort?: string
  ids?: string[]
}): Promise<{ rows: KeywordListRow[]; total: number }> {
  const conditions: ReturnType<typeof eq>[] = []
  if (!payload.all) {
    if (!payload.projectIds?.length) return { rows: [], total: 0 }
    conditions.push(inArray(projects.id, payload.projectIds))
  }
  if (payload.projectId) conditions.push(eq(keywords.projectId, payload.projectId))
  if (payload.search) conditions.push(ilike(keywords.phrase, `%${payload.search}%`))
  if (payload.locale) conditions.push(eq(keywords.locale, payload.locale))
  if (payload.ids?.length) conditions.push(inArray(keywords.id, payload.ids))
  if (payload.withoutSegment) {
    conditions.push(
      notExists(
        db
          .select({ id: keywordSegmentLinks.id })
          .from(keywordSegmentLinks)
          .where(eq(keywordSegmentLinks.keywordId, keywords.id)),
      ),
    )
  }
  if (payload.segmentId) {
    conditions.push(
      exists(
        db
          .select({ id: keywordSegmentLinks.id })
          .from(keywordSegmentLinks)
          .where(and(
            eq(keywordSegmentLinks.keywordId, keywords.id),
            eq(keywordSegmentLinks.segmentId, payload.segmentId),
          )),
      ),
    )
  }

  const pageCounts = db
    .select({
      keywordId: sitePageKeywords.keywordId,
      pageCount: count().as('page_count'),
    })
    .from(sitePageKeywords)
    .groupBy(sitePageKeywords.keywordId)
    .as('page_counts')

  if (payload.unattached === true) {
    conditions.push(isNull(pageCounts.keywordId))
  }

  const where = and(...conditions)

  const [{ value: total }] = await db
    .select({ value: count() })
    .from(keywords)
    .innerJoin(projects, eq(keywords.projectId, projects.id))
    .leftJoin(pageCounts, eq(pageCounts.keywordId, keywords.id))
    .where(where)

  const orderBy = buildOrderBy(
    payload.sort,
    {
      phrase: keywords.phrase,
      frequency: keywords.frequency,
      priority: keywords.priority,
      createdAt: keywords.createdAt,
      updatedAt: keywords.updatedAt,
    },
    desc(keywords.priority),
  )

  const rows = await db
    .select({
      id: keywords.id,
      projectId: keywords.projectId,
      phrase: keywords.phrase,
      locale: keywords.locale,
      frequency: keywords.frequency,
      priority: keywords.priority,
      createdAt: keywords.createdAt,
      updatedAt: keywords.updatedAt,
      projectName: projects.name,
      pageCount: pageCounts.pageCount,
    })
    .from(keywords)
    .innerJoin(projects, eq(keywords.projectId, projects.id))
    .leftJoin(pageCounts, eq(pageCounts.keywordId, keywords.id))
    .where(where)
    .orderBy(...orderBy)
    .limit(payload.limit)
    .offset((payload.page - 1) * payload.limit)

  const withCounts: KeywordListRow[] = rows.map(r => ({
    ...r,
    pageCount: Number(r.pageCount ?? 0),
    segments: [],
  }))

  return {
    rows: await attachSegments(withCounts),
    total: Number(total),
  }
}

export async function findById(id: string): Promise<KeywordRow | undefined> {
  const rows = await db.select().from(keywords).where(eq(keywords.id, id)).limit(1)
  return rows[0]
}

export async function findByIds(ids: string[]): Promise<KeywordRow[]> {
  if (ids.length === 0) return []
  return db.select().from(keywords).where(inArray(keywords.id, ids))
}

export async function findByProjectAndPhrase(
  projectId: string,
  phrase: string,
): Promise<KeywordRow | undefined> {
  const rows = await db
    .select()
    .from(keywords)
    .where(and(
      eq(keywords.projectId, projectId),
      sql`lower(${keywords.phrase}) = ${phrase.trim().toLowerCase()}`,
    ))
    .limit(1)
  return rows[0]
}

export async function create(data: KeywordInsert): Promise<KeywordRow> {
  const rows = await db.insert(keywords).values(data).returning()
  return rows[0]!
}

export async function update(
  id: string,
  data: Partial<Pick<KeywordRow, 'phrase' | 'locale' | 'frequency' | 'priority' | 'updatedAt'>>,
): Promise<KeywordRow | undefined> {
  const rows = await db.update(keywords).set(data).where(eq(keywords.id, id)).returning()
  return rows[0]
}

export async function removeMany(ids: string[]): Promise<KeywordRow[]> {
  return db.delete(keywords).where(inArray(keywords.id, ids)).returning()
}

export async function getSegments(keywordId: string): Promise<KeywordSegmentRef[]> {
  const rows = await db
    .select({
      id: keywordSegments.id,
      name: keywordSegments.name,
      color: keywordSegments.color,
    })
    .from(keywordSegmentLinks)
    .innerJoin(keywordSegments, eq(keywordSegmentLinks.segmentId, keywordSegments.id))
    .where(eq(keywordSegmentLinks.keywordId, keywordId))
    .orderBy(keywordSegments.name)
  return rows.map(r => ({ id: r.id, name: r.name, color: r.color }))
}

export async function setSegments(keywordId: string, segmentIds: string[]): Promise<KeywordSegmentRef[]> {
  await db.delete(keywordSegmentLinks).where(eq(keywordSegmentLinks.keywordId, keywordId))
  const unique = [...new Set(segmentIds)]
  if (unique.length === 0) return []
  await db.insert(keywordSegmentLinks).values(
    unique.map(segmentId => ({ keywordId, segmentId })),
  )
  return getSegments(keywordId)
}

export async function upsertByPhrase(data: {
  projectId: string
  phrase: string
  locale?: string | null
}): Promise<KeywordRow> {
  const phrase = data.phrase.trim()
  const existing = await findByProjectAndPhrase(data.projectId, phrase)
  if (existing) {
    if (data.locale !== undefined && data.locale !== existing.locale) {
      const updated = await update(existing.id, {
        locale: data.locale,
        updatedAt: new Date(),
      })
      return updated ?? existing
    }
    return existing
  }
  return create({
    projectId: data.projectId,
    phrase,
    locale: data.locale ?? null,
    priority: 0,
  })
}

export async function findAttach(
  sitePageId: string,
  keywordId: string,
): Promise<typeof sitePageKeywords.$inferSelect | undefined> {
  const rows = await db
    .select()
    .from(sitePageKeywords)
    .where(and(
      eq(sitePageKeywords.sitePageId, sitePageId),
      eq(sitePageKeywords.keywordId, keywordId),
    ))
    .limit(1)
  return rows[0]
}

export async function createAttach(data: {
  sitePageId: string
  keywordId: string
  sortOrder?: number
}): Promise<typeof sitePageKeywords.$inferSelect> {
  const existing = await findAttach(data.sitePageId, data.keywordId)
  if (existing) return existing
  const rows = await db
    .insert(sitePageKeywords)
    .values({
      sitePageId: data.sitePageId,
      keywordId: data.keywordId,
      sortOrder: data.sortOrder ?? 0,
    })
    .returning()
  return rows[0]!
}

export async function attachMany(payload: {
  keywordId: string
  sitePageIds: string[]
}): Promise<number> {
  let attached = 0
  for (const sitePageId of payload.sitePageIds) {
    const existing = await findAttach(sitePageId, payload.keywordId)
    if (existing) continue
    await db.insert(sitePageKeywords).values({
      sitePageId,
      keywordId: payload.keywordId,
      sortOrder: 0,
    })
    attached += 1
  }
  return attached
}

export async function detachMany(payload: {
  keywordId: string
  sitePageIds: string[]
}): Promise<number> {
  if (payload.sitePageIds.length === 0) return 0
  const rows = await db
    .delete(sitePageKeywords)
    .where(and(
      eq(sitePageKeywords.keywordId, payload.keywordId),
      inArray(sitePageKeywords.sitePageId, payload.sitePageIds),
    ))
    .returning()
  return rows.length
}
