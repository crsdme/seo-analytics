import { Queue } from 'bullmq'
import { getRedisConnection } from './connection.js'

export const INDEX_CHECK_QUEUE = 'index-checks'

export type IndexCheckJobData = {
  itemId: string
}

let queue: Queue<IndexCheckJobData> | null = null

export function getIndexCheckQueue(): Queue<IndexCheckJobData> {
  if (!queue) {
    queue = new Queue<IndexCheckJobData>(INDEX_CHECK_QUEUE, {
      connection: getRedisConnection(),
      defaultJobOptions: {
        attempts: 2,
        backoff: { type: 'exponential', delay: 5000 },
        removeOnComplete: 1000,
        removeOnFail: 5000,
      },
    })
  }
  return queue
}

export async function enqueueIndexCheckItems(itemIds: string[]): Promise<void> {
  const q = getIndexCheckQueue()
  for (const itemId of itemIds) {
    const jobId = `index-check-${itemId}`
    const existing = await q.getJob(jobId)
    if (existing) {
      const state = await existing.getState()
      if (state === 'active' || state === 'waiting' || state === 'delayed') continue
      await existing.remove()
    }
    await q.add('index-check', { itemId }, { jobId })
  }
}
