import type { LinkCheckResult, NotificationType } from '@seo/shared'
import { desc, eq } from 'drizzle-orm'
import { env } from '../config/env.js'
import { db, linkChecks, links, projects } from '../db/client.js'
import { waitForDomainSlot } from '../lib/domain-limiter.js'
import { emitNotifications } from '../lib/notifications.js'
import { computeNextCheckAt } from '../lib/next-check.js'
import { findTargetLink, parseRobotsSignals } from '../lib/parse-links.js'
import { hostnameOf } from '../lib/url.js'
import type { FetchTransport } from '../transport/types.js'

const BAD_RESULTS = new Set<LinkCheckResult>(['missing', 'anchor_mismatch', 'error'])

function linkNotificationType(result: LinkCheckResult): NotificationType | null {
  if (result === 'missing') return 'link.missing'
  if (result === 'anchor_mismatch') return 'link.anchor_mismatch'
  if (result === 'error') return 'link.error'
  return null
}

export async function processLinkCheck(linkId: string, transport: FetchTransport) {
  const rows = await db.select().from(links).where(eq(links.id, linkId)).limit(1)
  const link = rows[0]
  if (!link) {
    console.warn(`Link ${linkId} not found`)
    return
  }

  const domain = hostnameOf(link.sourceUrl)
  await waitForDomainSlot(domain, env.LINK_CHECK_DOMAIN_MAX, env.LINK_CHECK_DOMAIN_DURATION_MS)

  const started = Date.now()
  const fetched = await transport.fetch(link.sourceUrl, {
    timeoutMs: env.FETCH_TIMEOUT_MS,
    userAgent: env.FETCH_USER_AGENT,
    maxRedirects: 10,
  })
  const durationMs = Date.now() - started

  let result: LinkCheckResult = 'error'
  let foundHref: string | null = null
  let foundAnchor: string | null = null
  let foundRel: string[] | null = null
  let isDofollow: boolean | null = null
  let errorMessage: string | null = fetched.errorMessage ?? null

  const xRobotsTag = fetched.headers['x-robots-tag'] ?? null
  let metaRobots: string | null = null
  let isIndexable: boolean | null = null
  const redirectChain = fetched.redirectChain.length > 0 ? fetched.redirectChain : null

  if (!fetched.ok || fetched.status === 0) {
    result = 'error'
    if (fetched.status === 429) errorMessage = errorMessage ?? 'Rate limited (429)'
  }
  else {
    const robots = parseRobotsSignals(fetched.body, xRobotsTag)
    metaRobots = robots.metaRobots
    isIndexable = robots.isIndexable

    const found = findTargetLink(fetched.body, fetched.url || link.sourceUrl, link.targetUrl)
    if (!found) {
      result = 'missing'
    }
    else {
      foundHref = found.href
      foundAnchor = found.anchor
      foundRel = found.rel
      isDofollow = found.isDofollow
      if (
        link.expectedAnchor
        && found.anchor.toLowerCase() !== link.expectedAnchor.toLowerCase()
      ) {
        result = 'anchor_mismatch'
      }
      else {
        result = 'ok'
      }
    }
  }

  const now = new Date()
  const nextCheckAt = computeNextCheckAt(link.checkInterval, now)
  const previousCheck = (
    await db
      .select({ result: linkChecks.result })
      .from(linkChecks)
      .where(eq(linkChecks.linkId, link.id))
      .orderBy(desc(linkChecks.checkedAt))
      .limit(1)
  )[0]
  const previousResult = previousCheck?.result ?? 'unknown'

  await db.insert(linkChecks).values({
    linkId: link.id,
    checkedAt: now,
    result,
    httpStatus: fetched.status || null,
    foundHref,
    foundAnchor,
    errorMessage,
    durationMs,
    foundRel,
    isDofollow,
    metaRobots,
    xRobotsTag,
    isIndexable,
    redirectChain,
  })

  await db
    .update(links)
    .set({
      status: result,
      lastCheckedAt: now,
      nextCheckAt,
      foundRel,
      isDofollow,
      metaRobots,
      xRobotsTag,
      isIndexable,
      redirectChain,
      updatedAt: now,
    })
    .where(eq(links.id, link.id))

  const notifType = linkNotificationType(result)
  if (notifType && BAD_RESULTS.has(result) && previousResult !== result) {
    const project = (
      await db.select().from(projects).where(eq(projects.id, link.projectId)).limit(1)
    )[0]
    if (project) {
      await emitNotifications({
        type: notifType,
        projectId: project.id,
        ownerId: project.ownerId,
        entityType: 'link',
        entityId: link.id,
        title: `Ссылка: ${result}`,
        body: `${link.sourceUrl} → ${link.targetUrl}`,
        href: '/links',
      })
    }
  }

  console.log(`Checked ${link.id}: ${result} (${durationMs}ms)`)
}
