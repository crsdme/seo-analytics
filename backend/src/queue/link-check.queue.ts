import { Queue } from 'bullmq'
import { getRedisConnection } from './connection.js'

export const LINK_CHECK_QUEUE = 'link-checks'

export type LinkCheckJobData = {
  linkId: string
}

let queue: Queue<LinkCheckJobData> | null = null

export function getLinkCheckQueue(): Queue<LinkCheckJobData> {
  if (!queue) {
    queue = new Queue<LinkCheckJobData>(LINK_CHECK_QUEUE, {
      connection: getRedisConnection(),
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: 'exponential', delay: 5000 },
        removeOnComplete: 1000,
        removeOnFail: 5000,
      },
    })
  }
  return queue
}

export async function enqueueLinkCheck(linkId: string): Promise<void> {
  const q = getLinkCheckQueue()
  await q.add(
    'check',
    { linkId },
    {
      jobId: `link-${linkId}`,
      // allow re-enqueue after completion by removing existing completed job id conflict:
      // BullMQ rejects duplicate jobId if active; use remove+add pattern via opts
    },
  )
}

export async function enqueueLinkChecks(linkIds: string[]): Promise<{ enqueued: string[]; skipped: string[] }> {
  const enqueued: string[] = []
  const skipped: string[] = []
  const q = getLinkCheckQueue()

  for (const linkId of linkIds) {
    try {
      const existing = await q.getJob(`link-${linkId}`)
      if (existing) {
        const state = await existing.getState()
        if (state === 'active' || state === 'waiting' || state === 'delayed') {
          skipped.push(linkId)
          continue
        }
        await existing.remove()
      }
      await q.add('check', { linkId }, { jobId: `link-${linkId}` })
      enqueued.push(linkId)
    }
    catch {
      skipped.push(linkId)
    }
  }

  return { enqueued, skipped }
}
