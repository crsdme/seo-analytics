import { Queue } from 'bullmq'
import { getRedisConnection } from './connection.js'

export const LINK_SERP_INDEX_QUEUE = 'link-serp-index-checks'

export type LinkSerpIndexJobData = {
  linkId: string
}

let queue: Queue<LinkSerpIndexJobData> | null = null

export function getLinkSerpIndexQueue(): Queue<LinkSerpIndexJobData> {
  if (!queue) {
    queue = new Queue<LinkSerpIndexJobData>(LINK_SERP_INDEX_QUEUE, {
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

export async function enqueueLinkSerpIndexChecks(
  linkIds: string[],
): Promise<{ enqueued: string[]; skipped: string[] }> {
  const enqueued: string[] = []
  const skipped: string[] = []
  const q = getLinkSerpIndexQueue()

  for (const linkId of linkIds) {
    try {
      const existing = await q.getJob(`link-serp-${linkId}`)
      if (existing) {
        const state = await existing.getState()
        if (state === 'active' || state === 'waiting' || state === 'delayed') {
          skipped.push(linkId)
          continue
        }
        await existing.remove()
      }
      await q.add('inspect', { linkId }, { jobId: `link-serp-${linkId}` })
      enqueued.push(linkId)
    }
    catch {
      skipped.push(linkId)
    }
  }

  return { enqueued, skipped }
}
