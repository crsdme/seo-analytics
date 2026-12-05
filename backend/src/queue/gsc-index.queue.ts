import { Queue } from 'bullmq'
import { getRedisConnection } from './connection.js'

export const GSC_INDEX_QUEUE = 'gsc-index-checks'

export type GscIndexJobData = {
  linkId: string
}

let queue: Queue<GscIndexJobData> | null = null

export function getGscIndexQueue(): Queue<GscIndexJobData> {
  if (!queue) {
    queue = new Queue<GscIndexJobData>(GSC_INDEX_QUEUE, {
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

export async function enqueueGscIndexChecks(
  linkIds: string[],
): Promise<{ enqueued: string[]; skipped: string[] }> {
  const enqueued: string[] = []
  const skipped: string[] = []
  const q = getGscIndexQueue()

  for (const linkId of linkIds) {
    try {
      const existing = await q.getJob(`gsc-${linkId}`)
      if (existing) {
        const state = await existing.getState()
        if (state === 'active' || state === 'waiting' || state === 'delayed') {
          skipped.push(linkId)
          continue
        }
        await existing.remove()
      }
      await q.add('inspect', { linkId }, { jobId: `gsc-${linkId}` })
      enqueued.push(linkId)
    }
    catch {
      skipped.push(linkId)
    }
  }

  return { enqueued, skipped }
}
