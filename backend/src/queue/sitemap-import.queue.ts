import { Queue } from 'bullmq'
import { getRedisConnection } from './connection.js'

export const SITEMAP_IMPORT_QUEUE = 'sitemap-import'

export type SitemapImportJobData = {
  jobId: string
}

let queue: Queue<SitemapImportJobData> | null = null

export function getSitemapImportQueue(): Queue<SitemapImportJobData> {
  if (!queue) {
    queue = new Queue<SitemapImportJobData>(SITEMAP_IMPORT_QUEUE, {
      connection: getRedisConnection(),
      defaultJobOptions: {
        attempts: 2,
        backoff: { type: 'exponential', delay: 5000 },
        removeOnComplete: 500,
        removeOnFail: 2000,
      },
    })
  }
  return queue
}

export async function enqueueSitemapImport(jobId: string): Promise<void> {
  const q = getSitemapImportQueue()
  const bullJobId = `sitemap-import-${jobId}`
  const existing = await q.getJob(bullJobId)
  if (existing) {
    const state = await existing.getState()
    if (state === 'active' || state === 'waiting' || state === 'delayed') return
    await existing.remove()
  }
  await q.add('sitemap-import', { jobId }, { jobId: bullJobId })
}
