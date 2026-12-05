import { Queue } from 'bullmq'
import { getRedisConnection } from './connection.js'

export const SITE_PAGE_REFERENCE_SYNC_QUEUE = 'site-page-reference-sync'

export type SitePageReferenceSyncJobData = {
  sitePageId: string
}

let queue: Queue<SitePageReferenceSyncJobData> | null = null

export function getSitePageReferenceSyncQueue(): Queue<SitePageReferenceSyncJobData> {
  if (!queue) {
    queue = new Queue<SitePageReferenceSyncJobData>(SITE_PAGE_REFERENCE_SYNC_QUEUE, {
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

export async function enqueueSitePageReferenceSyncs(sitePageIds: string[]): Promise<void> {
  const q = getSitePageReferenceSyncQueue()
  for (const sitePageId of sitePageIds) {
    const jobId = `site-page-reference-sync-${sitePageId}`
    const existing = await q.getJob(jobId)
    if (existing) {
      const state = await existing.getState()
      if (state === 'active' || state === 'waiting' || state === 'delayed') continue
      await existing.remove()
    }
    await q.add('site-page-reference-sync', { sitePageId }, { jobId })
  }
}
