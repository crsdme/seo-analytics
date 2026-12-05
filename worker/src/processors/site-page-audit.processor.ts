import { eq } from 'drizzle-orm'
import { env } from '../config/env.js'
import { db, projects, sitePages, sitePageSnapshots } from '../db/client.js'
import { waitForDomainSlot } from '../lib/domain-limiter.js'
import { enrichImageBytes } from '../lib/enrich-image-bytes.js'
import { maybeEmitPageReferenceMismatch } from '../lib/notifications.js'
import { parsePageAudit } from '../lib/parse-page-audit.js'
import { hostnameOf } from '../lib/url.js'
import type { FetchTransport } from '../transport/types.js'

export async function processSitePageAudit(sitePageId: string, transport: FetchTransport) {
  const rows = await db.select().from(sitePages).where(eq(sitePages.id, sitePageId)).limit(1)
  const page = rows[0]
  if (!page) {
    console.warn(`Site page ${sitePageId} not found`)
    return
  }

  const project = (
    await db.select().from(projects).where(eq(projects.id, page.projectId)).limit(1)
  )[0]

  const domain = hostnameOf(page.url)
  await waitForDomainSlot(domain, env.LINK_CHECK_DOMAIN_MAX, env.LINK_CHECK_DOMAIN_DURATION_MS)

  const fetched = await transport.fetch(page.url, {
    timeoutMs: env.FETCH_TIMEOUT_MS,
    userAgent: env.FETCH_USER_AGENT,
    maxRedirects: 10,
  })

  const now = new Date()
  const xRobotsTag = fetched.headers['x-robots-tag'] ?? null

  if (!fetched.ok || fetched.status === 0 || !fetched.body) {
    await db.insert(sitePageSnapshots).values({
      sitePageId: page.id,
      fetchedAt: now,
      httpStatus: fetched.status || null,
      errorMessage: fetched.errorMessage ?? `HTTP ${fetched.status || 0}`,
    })
    await db
      .update(sitePages)
      .set({ lastAuditedAt: now, updatedAt: now })
      .where(eq(sitePages.id, page.id))
    return
  }

  const audit = parsePageAudit(fetched.body, page.url, xRobotsTag, project?.contentSelector)
  const images = await enrichImageBytes(audit.images, transport)

  await db.insert(sitePageSnapshots).values({
    sitePageId: page.id,
    fetchedAt: now,
    httpStatus: fetched.status,
    title: audit.title,
    metaDescription: audit.metaDescription,
    h1: audit.h1,
    canonical: audit.canonical,
    metaRobots: audit.metaRobots,
    xRobotsTag: audit.xRobotsTag,
    hreflang: audit.hreflang,
    imagesSummary: audit.imagesSummary,
    images,
    linksSummary: audit.linksSummary,
    links: audit.links,
    headingsSummary: audit.headingsSummary,
    headings: audit.headings,
    textHash: audit.textHash,
    textExcerpt: audit.textExcerpt,
    errorMessage: null,
  })
  await db
    .update(sitePages)
    .set({ lastAuditedAt: now, updatedAt: now })
    .where(eq(sitePages.id, page.id))

  await maybeEmitPageReferenceMismatch(page.id)
}
