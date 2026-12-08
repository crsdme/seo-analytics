import { Queue } from 'bullmq'
import { and, eq, lte, sql } from 'drizzle-orm'
import type { Redis } from 'ioredis'
import { env } from './config/env.js'
import { db, links } from './db/client.js'
import { runGoalChecks } from './lib/goal-check.js'

const LINK_CHECK_QUEUE = 'link-checks'

export function startScheduler(connection: Redis) {
  const linkQueue = new Queue(LINK_CHECK_QUEUE, { connection })

  const tick = async () => {
    try {
      const dueLinks = await db
        .select({ id: links.id })
        .from(links)
        .where(
          and(
            eq(links.isActive, true),
            sql`${links.checkInterval} <> 'manual'`,
            lte(links.nextCheckAt, new Date()),
          ),
        )
        .limit(100)

      for (const row of dueLinks) {
        const jobId = `link-${row.id}`
        const existing = await linkQueue.getJob(jobId)
        if (existing) {
          const state = await existing.getState()
          if (state === 'active' || state === 'waiting' || state === 'delayed') continue
          await existing.remove()
        }
        await linkQueue.add('check', { linkId: row.id }, { jobId })
        await db
          .update(links)
          .set({ status: 'checking', updatedAt: new Date() })
          .where(eq(links.id, row.id))
      }

      if (dueLinks.length) console.log(`Scheduler enqueued ${dueLinks.length} due links`)

      try {
        await runGoalChecks(connection)
      }
      catch (goalErr) {
        console.error('Goal check failed', goalErr)
      }
    }
    catch (err) {
      console.error('Scheduler tick failed', err)
    }
  }

  void tick()
  const handle = setInterval(tick, env.SCHEDULER_INTERVAL_MS)
  return () => clearInterval(handle)
}
