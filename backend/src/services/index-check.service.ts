import {
  successResponse,
  type CreateIndexCheckPayload,
  type GetIndexCheckPayload,
  type PauseIndexCheckPayload,
  type ResumeIndexCheckPayload,
} from '@seo/shared'
import { env } from '../config/env.js'
import { mapIndexCheckJobToDTO } from '../mappers/index-check.mapper.js'
import { enqueueIndexCheckItems } from '../queue/index-check.queue.js'
import * as indexCheckRepo from '../repositories/index-check.repository.js'
import { AppError, ForbiddenError, NotFoundError } from '../utils/errors.js'

function uniqueUrls(urls: string[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const raw of urls) {
    const url = raw.trim()
    if (!url || seen.has(url)) continue
    seen.add(url)
    out.push(url)
  }
  return out
}

async function assertJobOwner(jobId: string, userId: string) {
  const job = await indexCheckRepo.findJobById(jobId)
  if (!job) throw new NotFoundError('Index check job not found')
  if (job.userId !== userId) throw new ForbiddenError()
  return job
}

export async function createIndexCheck(userId: string, payload: CreateIndexCheckPayload) {
  const urls = uniqueUrls(payload.urls)
  const provider = env.INDEX_CHECK_PROVIDER || 'serp-html'
  const job = await indexCheckRepo.createJob({
    userId,
    status: 'pending',
    provider,
    totalCount: urls.length,
    doneCount: 0,
  })

  const items = await indexCheckRepo.createItems(
    urls.map((url, position) => ({
      jobId: job.id,
      url,
      position,
      status: 'pending' as const,
    })),
  )

  await indexCheckRepo.updateJob(job.id, { status: 'running', updatedAt: new Date() })
  await enqueueIndexCheckItems(items.map(i => i.id))

  const fresh = (await indexCheckRepo.findJobById(job.id))!
  const itemRows = await indexCheckRepo.listItemsByJobId(job.id)
  return successResponse(mapIndexCheckJobToDTO(fresh, itemRows), 'Created', 201)
}

export async function getIndexCheck(userId: string, payload: GetIndexCheckPayload) {
  const job = await assertJobOwner(payload.id, userId)
  const items = await indexCheckRepo.listItemsByJobId(job.id)
  return successResponse(mapIndexCheckJobToDTO(job, items))
}

export async function pauseIndexCheck(userId: string, payload: PauseIndexCheckPayload) {
  const job = await assertJobOwner(payload.id, userId)
  if (job.status === 'done') throw new AppError('Job already finished', 400)
  if (job.status === 'paused') {
    const items = await indexCheckRepo.listItemsByJobId(job.id)
    return successResponse(mapIndexCheckJobToDTO(job, items))
  }
  const updated = await indexCheckRepo.updateJob(job.id, {
    status: 'paused',
    updatedAt: new Date(),
  })
  const items = await indexCheckRepo.listItemsByJobId(job.id)
  return successResponse(mapIndexCheckJobToDTO(updated!, items))
}

export async function resumeIndexCheck(userId: string, payload: ResumeIndexCheckPayload) {
  const job = await assertJobOwner(payload.id, userId)
  if (job.status === 'done') throw new AppError('Job already finished', 400)
  if (job.status === 'running') {
    const items = await indexCheckRepo.listItemsByJobId(job.id)
    return successResponse(mapIndexCheckJobToDTO(job, items))
  }

  await indexCheckRepo.updateJob(job.id, { status: 'running', updatedAt: new Date() })
  const pendingIds = await indexCheckRepo.listPendingItemIds(job.id)
  await enqueueIndexCheckItems(pendingIds)

  const fresh = (await indexCheckRepo.findJobById(job.id))!
  const items = await indexCheckRepo.listItemsByJobId(job.id)
  return successResponse(mapIndexCheckJobToDTO(fresh, items))
}
