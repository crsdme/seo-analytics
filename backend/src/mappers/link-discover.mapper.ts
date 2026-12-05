import type { LinkDiscoverItemDTO, LinkDiscoverJobDTO, LinkDiscoverMatch } from '@seo/shared'
import type { LinkDiscoverItemRow, LinkDiscoverJobRow } from '../db/schema.js'

export function mapLinkDiscoverItemToDTO(row: LinkDiscoverItemRow): LinkDiscoverItemDTO {
  return {
    id: row.id,
    sourceUrl: row.sourceUrl,
    status: row.status,
    httpStatus: row.httpStatus,
    errorMessage: row.errorMessage,
    durationMs: row.durationMs,
    matches: (row.matches ?? []) as LinkDiscoverMatch[],
  }
}

export function mapLinkDiscoverJobToDTO(
  job: LinkDiscoverJobRow,
  items: LinkDiscoverItemRow[],
): LinkDiscoverJobDTO {
  return {
    id: job.id,
    status: job.status,
    totalCount: job.totalCount,
    doneCount: job.doneCount,
    createdAt: job.createdAt.toISOString(),
    updatedAt: job.updatedAt.toISOString(),
    items: items.map(mapLinkDiscoverItemToDTO),
  }
}
