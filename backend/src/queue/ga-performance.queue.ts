import type { GaPeriod, GaSyncJobStatus } from '@seo/shared'
import { Queue } from 'bullmq'
import { getRedisConnection } from './connection.js'

export const GA_PERFORMANCE_QUEUE = 'ga-performance-sync'

export type GaPerformanceJobData = {
  projectId: string
  /** Preferred view period; worker always pulls max available rolling windows. */
  period: GaPeriod
}

let queue: Queue<GaPerformanceJobData> | null = null

export function gaPerformanceJobId(projectId: string) {
  return `ga-perf-${projectId}`
}

export function getGaPerformanceQueue(): Queue<GaPerformanceJobData> {
  if (!queue) {
    queue = new Queue<GaPerformanceJobData>(GA_PERFORMANCE_QUEUE, {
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

export async function enqueueGaPerformanceSync(
  projectId: string,
  period: GaPeriod,
): Promise<{ enqueued: boolean; projectId: string; period: GaPeriod }> {
  const q = getGaPerformanceQueue()
  const jobId = gaPerformanceJobId(projectId)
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

export async function getGaPerformanceSyncStatus(
  projectId: string,
  _period?: GaPeriod,
): Promise<{ status: GaSyncJobStatus; finishedAt: Date | null; error: string | null }> {
  const q = getGaPerformanceQueue()
  const job = await q.getJob(gaPerformanceJobId(projectId))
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
