import { Queue } from 'bullmq'
import { getRedisConnection } from './connection.js'

export const SITE_PAGE_AUDIT_QUEUE = 'site-page-audit'

export type SitePageAuditJobData = {
  sitePageId: string
}

let queue: Queue<SitePageAuditJobData> | null = null

export function getSitePageAuditQueue(): Queue<SitePageAuditJobData> {
  if (!queue) {
    queue = new Queue<SitePageAuditJobData>(SITE_PAGE_AUDIT_QUEUE, {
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

export async function enqueueSitePageAudits(sitePageIds: string[]): Promise<void> {
  const q = getSitePageAuditQueue()
  for (const sitePageId of sitePageIds) {
    const jobId = `site-page-audit-${sitePageId}`
    const existing = await q.getJob(jobId)
    if (existing) {
      const state = await existing.getState()
      if (state === 'active' || state === 'waiting' || state === 'delayed') continue
      await existing.remove()
    }
    await q.add('site-page-audit', { sitePageId }, { jobId })
  }
}
