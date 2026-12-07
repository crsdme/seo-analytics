import { Queue } from 'bullmq'
import { getRedisConnection } from './connection.js'

export const TEXT_IMPORT_URL_QUEUE = 'text-import-url'

export type TextImportUrlJobData = {
  documentId: string
  url: string
  seedBody: boolean
  sourceId: string
}

let queue: Queue<TextImportUrlJobData> | null = null

export function getTextImportUrlQueue(): Queue<TextImportUrlJobData> {
  if (!queue) {
    queue = new Queue<TextImportUrlJobData>(TEXT_IMPORT_URL_QUEUE, {
      connection: getRedisConnection(),
      defaultJobOptions: {
        attempts: 2,
        backoff: { type: 'exponential', delay: 4000 },
        removeOnComplete: 500,
        removeOnFail: 2000,
      },
    })
  }
  return queue
}

export async function enqueueTextImportUrl(data: TextImportUrlJobData): Promise<void> {
  const q = getTextImportUrlQueue()
  const jobId = `text-import-${data.documentId}-${data.sourceId}`
  const existing = await q.getJob(jobId)
  if (existing) {
    const state = await existing.getState()
    if (state === 'active' || state === 'waiting' || state === 'delayed') return
    await existing.remove()
  }
  await q.add('import-url', data, { jobId })
}
