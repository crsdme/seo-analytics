import type { LinkDiscoverMatch } from '@seo/shared'
import { eq, sql } from 'drizzle-orm'
import { env } from '../config/env.js'
import {
  db,
  linkDiscoverItems,
  linkDiscoverJobs,
  projects,
} from '../db/client.js'
import { discoverProjectMatches } from '../lib/discover-links.js'
import { waitForDomainSlot } from '../lib/domain-limiter.js'
import { hostnameOf } from '../lib/url.js'
import type { FetchTransport } from '../transport/types.js'

async function incrementJobDone(jobId: string) {
  await db
    .update(linkDiscoverJobs)
    .set({
      doneCount: sql`${linkDiscoverJobs.doneCount} + 1`,
      status: sql`CASE
        WHEN ${linkDiscoverJobs.doneCount} + 1 >= ${linkDiscoverJobs.totalCount} THEN 'done'::link_discover_job_status
        ELSE 'running'::link_discover_job_status
      END`,
      updatedAt: new Date(),
    })
    .where(eq(linkDiscoverJobs.id, jobId))
}

export async function processLinkDiscover(itemId: string, transport: FetchTransport) {
  const itemRows = await db
    .select()
    .from(linkDiscoverItems)
    .where(eq(linkDiscoverItems.id, itemId))
    .limit(1)
  const item = itemRows[0]
  if (!item) {
    console.warn(`Discover item ${itemId} not found`)
    return
  }

  if (item.status === 'done' || item.status === 'error') {
    return
  }

  const jobRows = await db
    .select()
    .from(linkDiscoverJobs)
    .where(eq(linkDiscoverJobs.id, item.jobId))
    .limit(1)
  const job = jobRows[0]
  if (!job) {
    console.warn(`Discover job ${item.jobId} not found`)
    return
  }

  await db
    .update(linkDiscoverItems)
    .set({ status: 'running', updatedAt: new Date() })
    .where(eq(linkDiscoverItems.id, item.id))

  let finished = false
  try {
    const projectRows = await db
      .select({
        id: projects.id,
        name: projects.name,
        domain: projects.domain,
      })
      .from(projects)
      .where(eq(projects.ownerId, job.userId))

    const domain = hostnameOf(item.sourceUrl)
    await waitForDomainSlot(domain, env.LINK_CHECK_DOMAIN_MAX, env.LINK_CHECK_DOMAIN_DURATION_MS)

    const started = Date.now()
    const fetched = await transport.fetch(item.sourceUrl, {
      timeoutMs: env.FETCH_TIMEOUT_MS,
      userAgent: env.FETCH_USER_AGENT,
      maxRedirects: 10,
    })
    const durationMs = Date.now() - started

    let status: 'done' | 'error' = 'done'
    let matches: LinkDiscoverMatch[] = []
    let errorMessage: string | null = fetched.errorMessage ?? null

    if (!fetched.ok || fetched.status === 0) {
      status = 'error'
      if (fetched.status === 429) errorMessage = errorMessage ?? 'Rate limited (429)'
    }
    else if (projectRows.length > 0) {
      matches = discoverProjectMatches(
        fetched.body,
        fetched.url || item.sourceUrl,
        projectRows,
      )
    }

    await db
      .update(linkDiscoverItems)
      .set({
        status,
        httpStatus: fetched.status || null,
        errorMessage,
        durationMs,
        matches,
        updatedAt: new Date(),
      })
      .where(eq(linkDiscoverItems.id, item.id))

    await incrementJobDone(item.jobId)
    finished = true
    console.log(
      `Discover ${item.id}: ${status} matches=${matches.length} (${durationMs}ms)`,
    )
  }
  catch (err) {
    const message = err instanceof Error ? err.message : 'Discover failed'
    await db
      .update(linkDiscoverItems)
      .set({
        status: 'error',
        errorMessage: message,
        matches: [],
        updatedAt: new Date(),
      })
      .where(eq(linkDiscoverItems.id, item.id))
    if (!finished) await incrementJobDone(item.jobId)
    throw err
  }
}
