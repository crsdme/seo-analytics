import { and, eq, inArray, isNotNull, isNull } from 'drizzle-orm'
import { env } from '../config/env.js'
import { db, pageGroupLinks, projects, sitePages, sitemapImportJobs } from '../db/client.js'
import { waitForDomainSlot } from '../lib/domain-limiter.js'
import { parseSitemapXml } from '../lib/parse-sitemap.js'
import { hostnameMatchesDomain, normalizeSitePageUrl } from '../lib/site-page-url.js'
import { hostnameOf } from '../lib/url.js'
import type { FetchTransport } from '../transport/types.js'

const MAX_URLS = 10_000
const MAX_NESTED = 50

export async function processSitemapImport(jobId: string, transport: FetchTransport) {
  const jobs = await db.select().from(sitemapImportJobs).where(eq(sitemapImportJobs.id, jobId)).limit(1)
  const job = jobs[0]
  if (!job) {
    console.warn(`Sitemap import job ${jobId} not found`)
    return
  }

  const projectRows = await db.select().from(projects).where(eq(projects.id, job.projectId)).limit(1)
  const project = projectRows[0]
  if (!project) {
    await db
      .update(sitemapImportJobs)
      .set({ status: 'error', errorMessage: 'Project not found', updatedAt: new Date() })
      .where(eq(sitemapImportJobs.id, jobId))
    return
  }

  const sitemapUrl = job.sitemapUrl
  if (!sitemapUrl) {
    await db
      .update(sitemapImportJobs)
      .set({ status: 'error', errorMessage: 'Missing sitemap URL', updatedAt: new Date() })
      .where(eq(sitemapImportJobs.id, jobId))
    return
  }

  await db
    .update(sitemapImportJobs)
    .set({ status: 'running', updatedAt: new Date(), errorMessage: null })
    .where(eq(sitemapImportJobs.id, jobId))

  try {
    const collected = new Set<string>()
    const queue = [sitemapUrl]
    const visited = new Set<string>()
    let nestedCount = 0

    while (queue.length > 0 && collected.size < MAX_URLS) {
      const next = queue.shift()!
      if (visited.has(next)) continue
      visited.add(next)

      const domain = hostnameOf(next)
      await waitForDomainSlot(domain, env.LINK_CHECK_DOMAIN_MAX, env.LINK_CHECK_DOMAIN_DURATION_MS)

      const fetched = await transport.fetch(next, {
        timeoutMs: env.FETCH_TIMEOUT_MS,
        userAgent: env.FETCH_USER_AGENT,
        maxRedirects: 5,
        headers: { Accept: 'application/xml,text/xml,*/*' },
      })

      if (!fetched.ok || !fetched.body) {
        if (visited.size === 1) {
          throw new Error(fetched.errorMessage || `Failed to fetch sitemap (${fetched.status})`)
        }
        continue
      }

      const parsed = parseSitemapXml(fetched.body)
      for (const url of parsed.urls) {
        if (collected.size >= MAX_URLS) break
        collected.add(url)
      }
      for (const nested of parsed.nestedSitemaps) {
        if (nestedCount >= MAX_NESTED) break
        if (!visited.has(nested)) {
          queue.push(nested)
          nestedCount += 1
        }
      }
    }

    const inserts: Array<{
      projectId: string
      url: string
      path: string
      source: 'sitemap'
    }> = []
    const presentPaths: string[] = []

    for (const raw of collected) {
      const normalized = normalizeSitePageUrl(raw)
      if (!normalized) continue
      if (!hostnameMatchesDomain(normalized.url, project.domain)) continue
      inserts.push({
        projectId: project.id,
        url: normalized.url,
        path: normalized.path,
        source: 'sitemap',
      })
      presentPaths.push(normalized.path)
    }

    let imported = 0
    const chunkSize = 200
    for (let i = 0; i < inserts.length; i += chunkSize) {
      const chunk = inserts.slice(i, i + chunkSize)
      const result = await db
        .insert(sitePages)
        .values(chunk)
        .onConflictDoNothing({ target: [sitePages.projectId, sitePages.path] })
        .returning({ id: sitePages.id })
      imported += result.length
    }

    // Restore previously archived sitemap URLs that reappeared
    const now = new Date()
    const presentSet = new Set(presentPaths)
    for (let i = 0; i < presentPaths.length; i += 500) {
      const chunk = presentPaths.slice(i, i + 500)
      await db
        .update(sitePages)
        .set({ archivedAt: null, updatedAt: now })
        .where(
          and(
            eq(sitePages.projectId, project.id),
            eq(sitePages.source, 'sitemap'),
            isNotNull(sitePages.archivedAt),
            inArray(sitePages.path, chunk),
          ),
        )
    }

    // Soft-archive sitemap URLs missing from this import
    const activeSitemap = await db
      .select({ id: sitePages.id, path: sitePages.path })
      .from(sitePages)
      .where(
        and(
          eq(sitePages.projectId, project.id),
          eq(sitePages.source, 'sitemap'),
          isNull(sitePages.archivedAt),
        ),
      )
    const missingIds = activeSitemap.filter(row => !presentSet.has(row.path)).map(row => row.id)
    if (missingIds.length > 0) {
      for (let i = 0; i < missingIds.length; i += 500) {
        const chunk = missingIds.slice(i, i + 500)
        await db
          .update(sitePages)
          .set({ archivedAt: now, updatedAt: now })
          .where(inArray(sitePages.id, chunk))
      }
    }

    const groupIds = [...new Set((job.groupIds ?? []).filter(Boolean))]
    if (groupIds.length > 0 && presentPaths.length > 0) {
      const pageIds: string[] = []
      for (let i = 0; i < presentPaths.length; i += 500) {
        const chunk = presentPaths.slice(i, i + 500)
        const rows = await db
          .select({ id: sitePages.id })
          .from(sitePages)
          .where(and(
            eq(sitePages.projectId, project.id),
            inArray(sitePages.path, chunk),
          ))
        pageIds.push(...rows.map(r => r.id))
      }
      const links = pageIds.flatMap(sitePageId =>
        groupIds.map(groupId => ({ sitePageId, groupId })),
      )
      for (let i = 0; i < links.length; i += 500) {
        const chunk = links.slice(i, i + 500)
        await db
          .insert(pageGroupLinks)
          .values(chunk)
          .onConflictDoNothing({ target: [pageGroupLinks.sitePageId, pageGroupLinks.groupId] })
      }
    }

    await db
      .update(sitemapImportJobs)
      .set({
        status: 'done',
        totalCount: inserts.length,
        doneCount: inserts.length,
        importedCount: imported,
        updatedAt: new Date(),
        errorMessage: null,
      })
      .where(eq(sitemapImportJobs.id, jobId))
  }
  catch (err) {
    const message = err instanceof Error ? err.message : 'Sitemap import failed'
    await db
      .update(sitemapImportJobs)
      .set({ status: 'error', errorMessage: message, updatedAt: new Date() })
      .where(eq(sitemapImportJobs.id, jobId))
  }
}
