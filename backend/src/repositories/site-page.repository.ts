import { and, count, desc, eq, exists, ilike, inArray, isNotNull, isNull, notExists, or } from 'drizzle-orm'
import type { PageGroupRef } from '@seo/shared'
import { db } from '../db/client.js'
import {
  keywords,
  projects,
  sitePageKeywords,
  sitePages,
  pageGroupLinks,
  pageGroups,
  sitePageReferences,
  sitePageSnapshots,
  sitemapImportJobs,
  type SitePageInsert,
  type SitePageKeywordInsert,
  type SitePageKeywordRow,
  type SitePageReferenceRow,
  type SitePageRow,
  type SitePageSnapshotInsert,
  type SitePageSnapshotRow,
  type SitemapImportJobInsert,
  type SitemapImportJobRow,
} from '../db/schema.js'
import type { SitePageKeywordJoined, SitePageListRow } from '../mappers/site-page.mapper.js'
import { buildOrderBy } from '../utils/sort.js'

async function attachGroups(rows: SitePageListRow[]): Promise<SitePageListRow[]> {
  if (rows.length === 0) return rows
  const pageIds = rows.map(r => r.id)
  const links = await db
    .select({
      sitePageId: pageGroupLinks.sitePageId,
      id: pageGroups.id,
      name: pageGroups.name,
      color: pageGroups.color,
    })
    .from(pageGroupLinks)
    .innerJoin(pageGroups, eq(pageGroupLinks.groupId, pageGroups.id))
    .where(inArray(pageGroupLinks.sitePageId, pageIds))
    .orderBy(pageGroups.name)

  const byPage = new Map<string, PageGroupRef[]>()
  for (const link of links) {
    const list = byPage.get(link.sitePageId) ?? []
    list.push({ id: link.id, name: link.name, color: link.color })
    byPage.set(link.sitePageId, list)
  }

  return rows.map(row => ({
    ...row,
    groups: byPage.get(row.id) ?? [],
  }))
}

export async function listPages(payload: {
  all?: boolean
  projectIds?: string[]
  projectId?: string
  groupId?: string
  withoutGroup?: boolean
  neverAudited?: boolean
  archived?: 'active' | 'archived' | 'all'
  source?: 'sitemap' | 'manual'
  page: number
  limit: number
  search?: string
  sort?: string
}): Promise<{ rows: SitePageListRow[]; total: number }> {
  const conditions: ReturnType<typeof eq>[] = []
  if (!payload.all) {
    if (!payload.projectIds?.length) return { rows: [], total: 0 }
    conditions.push(inArray(projects.id, payload.projectIds))
  }
  if (payload.projectId) conditions.push(eq(sitePages.projectId, payload.projectId))
  if (payload.source) conditions.push(eq(sitePages.source, payload.source))
  if (payload.search) {
    conditions.push(
      or(
        ilike(sitePages.url, `%${payload.search}%`),
        ilike(sitePages.path, `%${payload.search}%`),
      )!,
    )
  }
  const archivedMode = payload.archived ?? 'active'
  if (archivedMode === 'active') conditions.push(isNull(sitePages.archivedAt))
  if (archivedMode === 'archived') conditions.push(isNotNull(sitePages.archivedAt))
  if (payload.neverAudited) conditions.push(isNull(sitePages.lastAuditedAt))
  if (payload.withoutGroup) {
    conditions.push(
      notExists(
        db
          .select({ id: pageGroupLinks.id })
          .from(pageGroupLinks)
          .where(eq(pageGroupLinks.sitePageId, sitePages.id)),
      ),
    )
  }
  if (payload.groupId) {
    conditions.push(
      exists(
        db
          .select({ id: pageGroupLinks.id })
          .from(pageGroupLinks)
          .where(
            and(
              eq(pageGroupLinks.sitePageId, sitePages.id),
              eq(pageGroupLinks.groupId, payload.groupId),
            ),
          ),
      ),
    )
  }
  const where = and(...conditions)

  const latestSnapshot = db
    .selectDistinctOn([sitePageSnapshots.sitePageId], {
      sitePageId: sitePageSnapshots.sitePageId,
      title: sitePageSnapshots.title,
      metaDescription: sitePageSnapshots.metaDescription,
      h1: sitePageSnapshots.h1,
      httpStatus: sitePageSnapshots.httpStatus,
      textHash: sitePageSnapshots.textHash,
    })
    .from(sitePageSnapshots)
    .orderBy(sitePageSnapshots.sitePageId, desc(sitePageSnapshots.fetchedAt))
    .as('latest_snapshot')

  const keywordCounts = db
    .select({
      sitePageId: sitePageKeywords.sitePageId,
      keywordCount: count().as('keyword_count'),
    })
    .from(sitePageKeywords)
    .groupBy(sitePageKeywords.sitePageId)
    .as('keyword_counts')

  const [{ value: total }] = await db
    .select({ value: count() })
    .from(sitePages)
    .innerJoin(projects, eq(sitePages.projectId, projects.id))
    .where(where)

  const orderBy = buildOrderBy(
    payload.sort,
    {
      url: sitePages.url,
      path: sitePages.path,
      lastAuditedAt: sitePages.lastAuditedAt,
      createdAt: sitePages.createdAt,
      updatedAt: sitePages.updatedAt,
    },
    desc(sitePages.createdAt),
  )

  const rows = await db
    .select({
      id: sitePages.id,
      projectId: sitePages.projectId,
      url: sitePages.url,
      path: sitePages.path,
      source: sitePages.source,
      archivedAt: sitePages.archivedAt,
      lastAuditedAt: sitePages.lastAuditedAt,
      createdAt: sitePages.createdAt,
      updatedAt: sitePages.updatedAt,
      projectName: projects.name,
      projectDomain: projects.domain,
      latestTitle: latestSnapshot.title,
      latestMetaDescription: latestSnapshot.metaDescription,
      latestH1: latestSnapshot.h1,
      latestHttpStatus: latestSnapshot.httpStatus,
      latestTextHash: latestSnapshot.textHash,
      keywordCount: keywordCounts.keywordCount,
    })
    .from(sitePages)
    .innerJoin(projects, eq(sitePages.projectId, projects.id))
    .leftJoin(latestSnapshot, eq(latestSnapshot.sitePageId, sitePages.id))
    .leftJoin(keywordCounts, eq(keywordCounts.sitePageId, sitePages.id))
    .where(where)
    .orderBy(...orderBy)
    .limit(payload.limit)
    .offset((payload.page - 1) * payload.limit)

  const withCounts = rows.map(r => ({
    ...r,
    keywordCount: Number(r.keywordCount ?? 0),
  }))

  return {
    rows: await attachGroups(withCounts),
    total: Number(total),
  }
}

export async function findById(id: string): Promise<SitePageListRow | undefined> {
  const latestSnapshot = db
    .selectDistinctOn([sitePageSnapshots.sitePageId], {
      sitePageId: sitePageSnapshots.sitePageId,
      title: sitePageSnapshots.title,
      metaDescription: sitePageSnapshots.metaDescription,
      h1: sitePageSnapshots.h1,
      httpStatus: sitePageSnapshots.httpStatus,
      textHash: sitePageSnapshots.textHash,
    })
    .from(sitePageSnapshots)
    .orderBy(sitePageSnapshots.sitePageId, desc(sitePageSnapshots.fetchedAt))
    .as('latest_snapshot')

  const rows = await db
    .select({
      id: sitePages.id,
      projectId: sitePages.projectId,
      url: sitePages.url,
      path: sitePages.path,
      source: sitePages.source,
      archivedAt: sitePages.archivedAt,
      lastAuditedAt: sitePages.lastAuditedAt,
      textBrief: sitePages.textBrief,
      textDraft: sitePages.textDraft,
      textDraftUpdatedAt: sitePages.textDraftUpdatedAt,
      createdAt: sitePages.createdAt,
      updatedAt: sitePages.updatedAt,
      projectName: projects.name,
      projectDomain: projects.domain,
      latestTitle: latestSnapshot.title,
      latestMetaDescription: latestSnapshot.metaDescription,
      latestH1: latestSnapshot.h1,
      latestHttpStatus: latestSnapshot.httpStatus,
      latestTextHash: latestSnapshot.textHash,
    })
    .from(sitePages)
    .innerJoin(projects, eq(sitePages.projectId, projects.id))
    .leftJoin(latestSnapshot, eq(latestSnapshot.sitePageId, sitePages.id))
    .where(eq(sitePages.id, id))
    .limit(1)

  if (!rows[0]) return undefined
  const [withGroups] = await attachGroups([rows[0]])
  return withGroups
}

export async function findByIds(ids: string[]): Promise<SitePageRow[]> {
  if (ids.length === 0) return []
  return db.select().from(sitePages).where(inArray(sitePages.id, ids))
}

export async function findByProjectAndPath(
  projectId: string,
  path: string,
): Promise<SitePageRow | undefined> {
  const rows = await db
    .select()
    .from(sitePages)
    .where(and(eq(sitePages.projectId, projectId), eq(sitePages.path, path)))
    .limit(1)
  return rows[0]
}

export async function findByProjectAndPaths(
  projectId: string,
  paths: string[],
): Promise<SitePageRow[]> {
  const unique = [...new Set(paths)]
  if (unique.length === 0) return []
  const out: SitePageRow[] = []
  const chunkSize = 500
  for (let i = 0; i < unique.length; i += chunkSize) {
    const chunk = unique.slice(i, i + chunkSize)
    const rows = await db
      .select()
      .from(sitePages)
      .where(and(eq(sitePages.projectId, projectId), inArray(sitePages.path, chunk)))
    out.push(...rows)
  }
  return out
}

export async function create(data: SitePageInsert): Promise<SitePageRow> {
  const rows = await db.insert(sitePages).values(data).returning()
  return rows[0]!
}

export async function upsertMany(
  rows: SitePageInsert[],
): Promise<{ imported: number; ids: string[] }> {
  if (rows.length === 0) return { imported: 0, ids: [] }
  let imported = 0
  const ids: string[] = []
  const chunkSize = 200
  for (let i = 0; i < rows.length; i += chunkSize) {
    const chunk = rows.slice(i, i + chunkSize)
    const result = await db
      .insert(sitePages)
      .values(chunk)
      .onConflictDoNothing({ target: [sitePages.projectId, sitePages.path] })
      .returning({ id: sitePages.id })
    imported += result.length
    ids.push(...result.map(r => r.id))
  }
  return { imported, ids }
}

export async function update(
  id: string,
  data: Partial<Pick<
    SitePageRow,
    | 'url'
    | 'path'
    | 'archivedAt'
    | 'lastAuditedAt'
    | 'textBrief'
    | 'textDraft'
    | 'textDraftUpdatedAt'
    | 'updatedAt'
  >>,
): Promise<SitePageRow | undefined> {
  const rows = await db.update(sitePages).set(data).where(eq(sitePages.id, id)).returning()
  return rows[0]
}

export async function removeMany(ids: string[]): Promise<SitePageRow[]> {
  return db.delete(sitePages).where(inArray(sitePages.id, ids)).returning()
}

export async function setPageGroups(sitePageId: string, groupIds: string[]): Promise<void> {
  await db.delete(pageGroupLinks).where(eq(pageGroupLinks.sitePageId, sitePageId))
  const unique = [...new Set(groupIds)]
  if (unique.length === 0) return
  await db.insert(pageGroupLinks).values(
    unique.map(groupId => ({ sitePageId, groupId })),
  )
}

export async function addPageGroups(sitePageId: string, groupIds: string[]): Promise<void> {
  const unique = [...new Set(groupIds)]
  if (unique.length === 0) return
  await db
    .insert(pageGroupLinks)
    .values(unique.map(groupId => ({ sitePageId, groupId })))
    .onConflictDoNothing({ target: [pageGroupLinks.sitePageId, pageGroupLinks.groupId] })
}

export async function removePageGroups(sitePageId: string, groupIds: string[]): Promise<void> {
  if (groupIds.length === 0) return
  await db
    .delete(pageGroupLinks)
    .where(
      and(
        eq(pageGroupLinks.sitePageId, sitePageId),
        inArray(pageGroupLinks.groupId, groupIds),
      ),
    )
}

export async function listGroupIdsForPage(sitePageId: string): Promise<string[]> {
  const rows = await db
    .select({ groupId: pageGroupLinks.groupId })
    .from(pageGroupLinks)
    .where(eq(pageGroupLinks.sitePageId, sitePageId))
  return rows.map(r => r.groupId)
}

export async function archiveMany(ids: string[], at = new Date()): Promise<SitePageRow[]> {
  if (ids.length === 0) return []
  return db
    .update(sitePages)
    .set({ archivedAt: at, updatedAt: at })
    .where(inArray(sitePages.id, ids))
    .returning()
}

export async function restoreMany(ids: string[]): Promise<SitePageRow[]> {
  if (ids.length === 0) return []
  return db
    .update(sitePages)
    .set({ archivedAt: null, updatedAt: new Date() })
    .where(inArray(sitePages.id, ids))
    .returning()
}

export async function archiveMissingSitemapPages(
  projectId: string,
  presentPaths: string[],
): Promise<number> {
  const now = new Date()
  const present = new Set(presentPaths)
  const active = await db
    .select({ id: sitePages.id, path: sitePages.path })
    .from(sitePages)
    .where(
      and(
        eq(sitePages.projectId, projectId),
        eq(sitePages.source, 'sitemap'),
        isNull(sitePages.archivedAt),
      ),
    )
  const toArchive = active.filter(row => !present.has(row.path)).map(row => row.id)
  if (toArchive.length === 0) return 0
  const rows = await archiveMany(toArchive, now)
  return rows.length
}

export async function unarchivePresentSitemapPages(
  projectId: string,
  presentPaths: string[],
): Promise<number> {
  if (presentPaths.length === 0) return 0
  const now = new Date()
  // chunk to avoid oversized IN lists
  let restored = 0
  const chunkSize = 500
  for (let i = 0; i < presentPaths.length; i += chunkSize) {
    const chunk = presentPaths.slice(i, i + chunkSize)
    const rows = await db
      .update(sitePages)
      .set({ archivedAt: null, updatedAt: now })
      .where(
        and(
          eq(sitePages.projectId, projectId),
          eq(sitePages.source, 'sitemap'),
          isNotNull(sitePages.archivedAt),
          inArray(sitePages.path, chunk),
        ),
      )
      .returning({ id: sitePages.id })
    restored += rows.length
  }
  return restored
}

export async function listKeywords(sitePageId: string): Promise<SitePageKeywordJoined[]> {
  return db
    .select({
      id: sitePageKeywords.id,
      sitePageId: sitePageKeywords.sitePageId,
      keywordId: sitePageKeywords.keywordId,
      sortOrder: sitePageKeywords.sortOrder,
      createdAt: sitePageKeywords.createdAt,
      updatedAt: sitePageKeywords.updatedAt,
      phrase: keywords.phrase,
      locale: keywords.locale,
    })
    .from(sitePageKeywords)
    .innerJoin(keywords, eq(keywords.id, sitePageKeywords.keywordId))
    .where(eq(sitePageKeywords.sitePageId, sitePageId))
    .orderBy(sitePageKeywords.sortOrder, sitePageKeywords.createdAt)
}

export async function findKeywordById(id: string): Promise<SitePageKeywordJoined | undefined> {
  const rows = await db
    .select({
      id: sitePageKeywords.id,
      sitePageId: sitePageKeywords.sitePageId,
      keywordId: sitePageKeywords.keywordId,
      sortOrder: sitePageKeywords.sortOrder,
      createdAt: sitePageKeywords.createdAt,
      updatedAt: sitePageKeywords.updatedAt,
      phrase: keywords.phrase,
      locale: keywords.locale,
    })
    .from(sitePageKeywords)
    .innerJoin(keywords, eq(keywords.id, sitePageKeywords.keywordId))
    .where(eq(sitePageKeywords.id, id))
    .limit(1)
  return rows[0]
}

export async function findKeywordsByIds(ids: string[]): Promise<SitePageKeywordJoined[]> {
  if (ids.length === 0) return []
  return db
    .select({
      id: sitePageKeywords.id,
      sitePageId: sitePageKeywords.sitePageId,
      keywordId: sitePageKeywords.keywordId,
      sortOrder: sitePageKeywords.sortOrder,
      createdAt: sitePageKeywords.createdAt,
      updatedAt: sitePageKeywords.updatedAt,
      phrase: keywords.phrase,
      locale: keywords.locale,
    })
    .from(sitePageKeywords)
    .innerJoin(keywords, eq(keywords.id, sitePageKeywords.keywordId))
    .where(inArray(sitePageKeywords.id, ids))
}

export async function createKeyword(data: SitePageKeywordInsert): Promise<SitePageKeywordJoined> {
  const rows = await db.insert(sitePageKeywords).values(data).returning()
  const created = rows[0]!
  const joined = await findKeywordById(created.id)
  return joined!
}

export async function updateKeyword(
  id: string,
  data: Partial<Pick<SitePageKeywordRow, 'sortOrder' | 'updatedAt'>>,
): Promise<SitePageKeywordJoined | undefined> {
  await db
    .update(sitePageKeywords)
    .set(data)
    .where(eq(sitePageKeywords.id, id))
  return findKeywordById(id)
}

export async function removeKeywords(ids: string[]): Promise<SitePageKeywordJoined[]> {
  const existing = await findKeywordsByIds(ids)
  if (existing.length === 0) return []
  await db.delete(sitePageKeywords).where(inArray(sitePageKeywords.id, ids))
  return existing
}

export async function listSnapshots(payload: {
  sitePageId: string
  page: number
  limit: number
}): Promise<{ rows: SitePageSnapshotRow[]; total: number }> {
  const where = eq(sitePageSnapshots.sitePageId, payload.sitePageId)
  const [{ value: total }] = await db
    .select({ value: count() })
    .from(sitePageSnapshots)
    .where(where)

  const rows = await db
    .select()
    .from(sitePageSnapshots)
    .where(where)
    .orderBy(desc(sitePageSnapshots.fetchedAt))
    .limit(payload.limit)
    .offset((payload.page - 1) * payload.limit)

  return { rows, total: Number(total) }
}

export async function findLatestSnapshot(sitePageId: string): Promise<SitePageSnapshotRow | undefined> {
  const rows = await db
    .select()
    .from(sitePageSnapshots)
    .where(eq(sitePageSnapshots.sitePageId, sitePageId))
    .orderBy(desc(sitePageSnapshots.fetchedAt))
    .limit(1)
  return rows[0]
}

export async function findReference(sitePageId: string): Promise<SitePageReferenceRow | undefined> {
  const rows = await db
    .select()
    .from(sitePageReferences)
    .where(eq(sitePageReferences.sitePageId, sitePageId))
    .limit(1)
  return rows[0]
}

export async function createSnapshot(data: SitePageSnapshotInsert): Promise<SitePageSnapshotRow> {
  const rows = await db.insert(sitePageSnapshots).values(data).returning()
  return rows[0]!
}

export async function createImportJob(data: SitemapImportJobInsert): Promise<SitemapImportJobRow> {
  const rows = await db.insert(sitemapImportJobs).values(data).returning()
  return rows[0]!
}

export async function findImportJobById(id: string): Promise<SitemapImportJobRow | undefined> {
  const rows = await db.select().from(sitemapImportJobs).where(eq(sitemapImportJobs.id, id)).limit(1)
  return rows[0]
}

export async function updateImportJob(
  id: string,
  data: Partial<
    Pick<
      SitemapImportJobRow,
      | 'status'
      | 'sitemapUrl'
      | 'totalCount'
      | 'doneCount'
      | 'importedCount'
      | 'errorMessage'
      | 'updatedAt'
    >
  >,
): Promise<SitemapImportJobRow | undefined> {
  const rows = await db
    .update(sitemapImportJobs)
    .set(data)
    .where(eq(sitemapImportJobs.id, id))
    .returning()
  return rows[0]
}
