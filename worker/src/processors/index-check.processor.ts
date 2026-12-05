import { eq, sql } from 'drizzle-orm'
import { env } from '../config/env.js'
import { db, indexCheckItems, indexCheckJobs } from '../db/client.js'
import { createIndexCheckProvider } from '../index-check/factory.js'
import { waitForDomainSlot } from '../lib/domain-limiter.js'
import type { FetchTransport } from '../transport/types.js'

const consecutiveBlocked = new Map<string, number>()

async function incrementJobDone(jobId: string) {
  await db
    .update(indexCheckJobs)
    .set({
      doneCount: sql`${indexCheckJobs.doneCount} + 1`,
      status: sql`CASE
        WHEN ${indexCheckJobs.status} = 'paused'::index_check_job_status THEN 'paused'::index_check_job_status
        WHEN ${indexCheckJobs.doneCount} + 1 >= ${indexCheckJobs.totalCount} THEN 'done'::index_check_job_status
        ELSE 'running'::index_check_job_status
      END`,
      updatedAt: new Date(),
    })
    .where(eq(indexCheckJobs.id, jobId))
}

export async function processIndexCheckItem(itemId: string, transport: FetchTransport) {
  const itemRows = await db
    .select()
    .from(indexCheckItems)
    .where(eq(indexCheckItems.id, itemId))
    .limit(1)
  const item = itemRows[0]
  if (!item) {
    console.warn(`Index check item ${itemId} not found`)
    return
  }

  if (item.status === 'done' || item.status === 'error') {
    return
  }

  const jobRows = await db
    .select()
    .from(indexCheckJobs)
    .where(eq(indexCheckJobs.id, item.jobId))
    .limit(1)
  const job = jobRows[0]
  if (!job) {
    console.warn(`Index check job ${item.jobId} not found`)
    return
  }

  if (job.status === 'paused') {
    await db
      .update(indexCheckItems)
      .set({ status: 'pending', updatedAt: new Date() })
      .where(eq(indexCheckItems.id, item.id))
    console.log(`Index check ${item.id}: skipped (job paused)`)
    return
  }

  await db
    .update(indexCheckItems)
    .set({ status: 'running', updatedAt: new Date() })
    .where(eq(indexCheckItems.id, item.id))

  const provider = createIndexCheckProvider(transport)
  let finished = false

  try {
    await waitForDomainSlot(
      'google-serp',
      1,
      Math.max(env.INDEX_CHECK_DELAY_MS, 3000),
    )
    const jitter = Math.floor(Math.random() * Math.max(env.INDEX_CHECK_JITTER_MS, 1))
    await new Promise(resolve => setTimeout(resolve, jitter))

    const started = Date.now()
    const result = await provider.check(item.url)
    const durationMs = Date.now() - started

    const itemStatus = result.verdict === 'error' ? 'error' : 'done'
    await db
      .update(indexCheckItems)
      .set({
        status: itemStatus,
        verdict: result.verdict,
        httpStatus: result.httpStatus ?? null,
        errorMessage: result.errorMessage ?? null,
        durationMs,
        provider: result.provider,
        rawSnippet: result.rawSnippet ?? null,
        updatedAt: new Date(),
      })
      .where(eq(indexCheckItems.id, item.id))

    await incrementJobDone(item.jobId)
    finished = true

    if (result.verdict === 'blocked') {
      const n = (consecutiveBlocked.get(job.id) ?? 0) + 1
      consecutiveBlocked.set(job.id, n)
      if (n >= env.INDEX_CHECK_AUTO_PAUSE_BLOCKED) {
        await db
          .update(indexCheckJobs)
          .set({ status: 'paused', updatedAt: new Date() })
          .where(eq(indexCheckJobs.id, job.id))
        consecutiveBlocked.set(job.id, 0)
        console.warn(
          `Index check job ${job.id}: auto-paused after ${n} consecutive blocked results`,
        )
      }
    }
    else {
      consecutiveBlocked.set(job.id, 0)
    }

    console.log(`Index check ${item.id}: ${result.verdict} (${durationMs}ms)`)
  }
  catch (err) {
    const message = err instanceof Error ? err.message : 'Index check failed'
    await db
      .update(indexCheckItems)
      .set({
        status: 'error',
        verdict: 'error',
        errorMessage: message,
        provider: provider.name,
        updatedAt: new Date(),
      })
      .where(eq(indexCheckItems.id, item.id))
    if (!finished) await incrementJobDone(item.jobId)
    throw err
  }
}
