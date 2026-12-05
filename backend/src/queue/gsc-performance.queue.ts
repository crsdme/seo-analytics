import type { GscPeriod, GscSyncJobStatus } from '@seo/shared'
import { Queue } from 'bullmq'
import { getRedisConnection } from './connection.js'

export const GSC_PERFORMANCE_QUEUE = 'gsc-performance-sync'

export type GscPerformanceJobData = {
  projectId: string
  /** Preferred view period; worker always pulls max available rolling windows. */
  period: GscPeriod
}

let queue: Queue<GscPerformanceJobData> | null = null

export function gscPerformanceJobId(projectId: string) {
  return `gsc-perf-${projectId}`
}

export function getGscPerformanceQueue(): Queue<GscPerformanceJobData> {
  if (!queue) {
    queue = new Queue<GscPerformanceJobData>(GSC_PERFORMANCE_QUEUE, {
      connection: getRedisConnection(),
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: 'exponential', delay: 10000 },
        removeOnComplete: 100,
        removeOnFail: 500,
      },
    })
  }
  return queue
}

export async function enqueueGscPerformanceSync(
  projectId: string,
  period: GscPeriod,
): Promise<{ enqueued: boolean; projectId: string; period: GscPeriod }> {
  const q = getGscPerformanceQueue()
  const jobId = gscPerformanceJobId(projectId)
  const existing = await q.getJob(jobId)
  if (existing) {
    const state = await existing.getState()
    if (state === 'active' || state === 'waiting' || state === 'delayed') {
      return { enqueued: false, projectId, period }
    }
    await existing.remove()
  }
  await q.add('sync', { projectId, period }, { jobId })
  return { enqueued: true, projectId, period }
}

export async function getGscPerformanceSyncStatus(
  projectId: string,
  _period?: GscPeriod,
): Promise<{ status: GscSyncJobStatus; finishedAt: Date | null; error: string | null }> {
  const q = getGscPerformanceQueue()
  const job = await q.getJob(gscPerformanceJobId(projectId))
  if (!job) return { status: 'idle', finishedAt: null, error: null }

  const state = await job.getState()
  if (state === 'waiting' || state === 'delayed' || state === 'prioritized' || state === 'waiting-children') {
    return { status: 'waiting', finishedAt: null, error: null }
  }
  if (state === 'active') {
    return { status: 'active', finishedAt: null, error: null }
  }
  if (state === 'completed') {
    return {
      status: 'completed',
      finishedAt: job.finishedOn ? new Date(job.finishedOn) : null,
      error: null,
    }
  }
  if (state === 'failed') {
    return {
      status: 'failed',
      finishedAt: job.finishedOn ? new Date(job.finishedOn) : null,
      error: job.failedReason || null,
    }
  }
  return { status: 'idle', finishedAt: null, error: null }
}
