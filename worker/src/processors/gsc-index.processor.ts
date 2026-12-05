import { eq, sql } from 'drizzle-orm'
import { db, googleConnections, gscUrlInspections, links, projects } from '../db/client.js'
import { hostnameOf } from '../lib/url.js'
import { inspectWithConnection } from '../integrations/google/gsc.js'

const DAILY_LIMIT = 2000

function todayKey() {
  return new Date().toISOString().slice(0, 10)
}

function propertyMatchesUrl(propertyUri: string, url: string, projectDomain: string): boolean {
  try {
    const host = hostnameOf(url).toLowerCase().replace(/^www\./, '')
    const domain = projectDomain.toLowerCase().replace(/^www\./, '')
    if (host === domain || host.endsWith(`.${domain}`)) return true
    if (propertyUri.startsWith('sc-domain:')) {
      const d = propertyUri.slice('sc-domain:'.length).toLowerCase().replace(/^www\./, '')
      return host === d || host.endsWith(`.${d}`)
    }
    try {
      const propHost = hostnameOf(propertyUri).toLowerCase().replace(/^www\./, '')
      if (host === propHost || host.endsWith(`.${propHost}`)) return true
      if (url.startsWith(propertyUri.replace(/\/$/, ''))) return true
    }
    catch {
      // ignore
    }
    return false
  }
  catch {
    return false
  }
}

async function tryConsumeQuota(propertyUri: string): Promise<boolean> {
  const day = todayKey()
  const result = await db.execute(sql`
    INSERT INTO gsc_quota_counters (property_uri, day, used)
    VALUES (${propertyUri}, ${day}, 1)
    ON CONFLICT (property_uri, day)
    DO UPDATE SET used = gsc_quota_counters.used + 1
    WHERE gsc_quota_counters.used < ${DAILY_LIMIT}
    RETURNING id
  `)
  return (result.rowCount ?? 0) > 0
}

async function failLink(linkId: string, errorMessage: string) {
  const now = new Date()
  await db.insert(gscUrlInspections).values({
    linkId,
    inspectedAt: now,
    verdict: 'error',
    errorMessage,
  })
  await db
    .update(links)
    .set({
      gscIndexStatus: 'error',
      gscCheckedAt: now,
      updatedAt: now,
    })
    .where(eq(links.id, linkId))
  console.warn(`GSC ${linkId}: ${errorMessage}`)
}

export async function processGscIndexCheck(linkId: string) {
  const rows = await db
    .select({
      link: links,
      project: projects,
    })
    .from(links)
    .innerJoin(projects, eq(links.projectId, projects.id))
    .where(eq(links.id, linkId))
    .limit(1)

  const row = rows[0]
  if (!row) {
    console.warn(`GSC: link ${linkId} not found`)
    return
  }

  const { link, project } = row
  const propertyUri = project.gscPropertyUri
  if (!propertyUri) {
    await failLink(link.id, 'Project has no GSC property bound — edit the project and select a property')
    return
  }

  let connectionId = project.googleConnectionId
  if (!connectionId) {
    const fallback = await db
      .select({ id: googleConnections.id })
      .from(googleConnections)
      .where(eq(googleConnections.userId, project.ownerId))
      .limit(1)
    connectionId = fallback[0]?.id ?? null
  }
  if (!connectionId) {
    await failLink(link.id, 'No Google account connected — open Integrations and connect Google')
    return
  }

  if (!propertyMatchesUrl(propertyUri, link.targetUrl, project.domain)) {
    await failLink(
      link.id,
      `targetUrl host does not match project domain/GSC property (target=${link.targetUrl}, domain=${project.domain}, property=${propertyUri})`,
    )
    return
  }

  const allowed = await tryConsumeQuota(propertyUri)
  if (!allowed) {
    const next = new Date()
    next.setUTCDate(next.getUTCDate() + 1)
    next.setUTCHours(0, 5, 0, 0)
    await db
      .update(links)
      .set({ nextGscCheckAt: next, updatedAt: new Date() })
      .where(eq(links.id, link.id))
    console.warn(`GSC quota exceeded for ${propertyUri}`)
    return
  }

  const result = await inspectWithConnection(connectionId, link.targetUrl, propertyUri)
  const now = new Date()

  await db.insert(gscUrlInspections).values({
    linkId: link.id,
    inspectedAt: now,
    verdict: result.verdict,
    coverageState: result.coverageState,
    crawledAs: result.crawledAs,
    indexingState: result.indexingState,
    pageFetchState: result.pageFetchState,
    errorMessage: result.errorMessage ?? null,
    raw: result.raw,
  })

  await db
    .update(links)
    .set({
      gscIndexStatus: result.verdict,
      gscCheckedAt: now,
      nextGscCheckAt: null,
      updatedAt: now,
    })
    .where(eq(links.id, link.id))

  console.log(`GSC inspected ${link.id}: ${result.verdict}${result.errorMessage ? ` (${result.errorMessage})` : ''}`)
}
