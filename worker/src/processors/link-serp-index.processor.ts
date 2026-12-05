import { eq } from 'drizzle-orm'
import { env } from '../config/env.js'
import { db, links, linkSerpInspections } from '../db/client.js'
import { createIndexCheckProvider } from '../index-check/factory.js'
import { waitForDomainSlot } from '../lib/domain-limiter.js'
import type { FetchTransport } from '../transport/types.js'

export async function processLinkSerpIndexCheck(linkId: string, transport: FetchTransport) {
  const rows = await db
    .select()
    .from(links)
    .where(eq(links.id, linkId))
    .limit(1)

  const link = rows[0]
  if (!link) {
    console.warn(`Link SERP index: link ${linkId} not found`)
    return
  }

  const provider = createIndexCheckProvider(transport)

  try {
    await waitForDomainSlot(
      'google-serp',
      1,
      Math.max(env.INDEX_CHECK_DELAY_MS, 3000),
    )
    const jitter = Math.floor(Math.random() * Math.max(env.INDEX_CHECK_JITTER_MS, 1))
    await new Promise(resolve => setTimeout(resolve, jitter))

    const started = Date.now()
    const result = await provider.check(link.sourceUrl)
    const durationMs = Date.now() - started
    const now = new Date()

    await db.insert(linkSerpInspections).values({
      linkId: link.id,
      inspectedAt: now,
      verdict: result.verdict,
      httpStatus: result.httpStatus ?? null,
      errorMessage: result.errorMessage ?? null,
      durationMs,
      provider: result.provider,
      rawSnippet: result.rawSnippet ?? null,
    })

    await db
      .update(links)
      .set({
        serpIndexStatus: result.verdict,
        serpIndexCheckedAt: now,
        updatedAt: now,
      })
      .where(eq(links.id, link.id))

    console.log(
      `Link SERP index ${link.id}: ${result.verdict} donor=${link.sourceUrl} (${durationMs}ms)`,
    )
  }
  catch (err) {
    const message = err instanceof Error ? err.message : 'Donor index check failed'
    const now = new Date()
    await db.insert(linkSerpInspections).values({
      linkId: link.id,
      inspectedAt: now,
      verdict: 'error',
      errorMessage: message,
      provider: provider.name,
    })
    await db
      .update(links)
      .set({
        serpIndexStatus: 'error',
        serpIndexCheckedAt: now,
        updatedAt: now,
      })
      .where(eq(links.id, link.id))
    throw err
  }
}
