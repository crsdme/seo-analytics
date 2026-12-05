import {
  successResponse,
  type CreateLinkDiscoverPayload,
  type GetLinkDiscoverPayload,
} from '@seo/shared'
import { mapLinkDiscoverJobToDTO } from '../mappers/link-discover.mapper.js'
import { enqueueLinkDiscoverItems } from '../queue/link-discover.queue.js'
import * as discoverRepo from '../repositories/link-discover.repository.js'
import { ForbiddenError, NotFoundError } from '../utils/errors.js'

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

export async function createDiscover(userId: string, payload: CreateLinkDiscoverPayload) {
  const urls = uniqueUrls(payload.urls)
  const job = await discoverRepo.createJob({
    userId,
    status: 'pending',
    totalCount: urls.length,
    doneCount: 0,
  })

  const items = await discoverRepo.createItems(
    urls.map((sourceUrl, position) => ({
      jobId: job.id,
      sourceUrl,
      position,
      status: 'pending' as const,
      matches: [],
    })),
  )

  await discoverRepo.updateJob(job.id, { status: 'running', updatedAt: new Date() })
  await enqueueLinkDiscoverItems(items.map(i => i.id))

  const fresh = (await discoverRepo.findJobById(job.id))!
  const itemRows = await discoverRepo.listItemsByJobId(job.id)
  return successResponse(mapLinkDiscoverJobToDTO(fresh, itemRows), 'Created', 201)
}

export async function getDiscover(userId: string, payload: GetLinkDiscoverPayload) {
  const job = await discoverRepo.findJobById(payload.id)
  if (!job) throw new NotFoundError('Discover job not found')
  if (job.userId !== userId) throw new ForbiddenError()

  const items = await discoverRepo.listItemsByJobId(job.id)
  return successResponse(mapLinkDiscoverJobToDTO(job, items))
}
