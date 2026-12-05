import { Queue } from 'bullmq'
import { getRedisConnection } from './connection.js'

export const LINK_DISCOVER_QUEUE = 'link-discovers'

export type LinkDiscoverJobData = {
  itemId: string
}

let queue: Queue<LinkDiscoverJobData> | null = null

export function getLinkDiscoverQueue(): Queue<LinkDiscoverJobData> {
  if (!queue) {
    queue = new Queue<LinkDiscoverJobData>(LINK_DISCOVER_QUEUE, {
      connection: getRedisConnection(),
      defaultJobOptions: {
        attempts: 2,
        backoff: { type: 'exponential', delay: 3000 },
        removeOnComplete: 1000,
        removeOnFail: 5000,
      },
    })
  }
  return queue
}

export async function enqueueLinkDiscoverItems(itemIds: string[]): Promise<void> {
  const q = getLinkDiscoverQueue()
  for (const itemId of itemIds) {
    const jobId = `discover-${itemId}`
    const existing = await q.getJob(jobId)
    if (existing) {
      const state = await existing.getState()
      if (state === 'active' || state === 'waiting' || state === 'delayed') continue
      await existing.remove()
    }
    await q.add('discover', { itemId }, { jobId })
  }
}
