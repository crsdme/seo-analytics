import type { IndexCheckItemDTO, IndexCheckJobDTO } from '@seo/shared'
import type { IndexCheckItemRow, IndexCheckJobRow } from '../db/schema.js'
import { toIsoRequired } from '../utils/dates.js'

export function mapIndexCheckItemToDTO(row: IndexCheckItemRow): IndexCheckItemDTO {
  return {
    id: row.id,
    url: row.url,
    position: row.position,
    status: row.status,
    verdict: row.verdict,
    httpStatus: row.httpStatus,
    errorMessage: row.errorMessage,
    durationMs: row.durationMs,
    provider: row.provider,
  }
}

export function mapIndexCheckJobToDTO(
  job: IndexCheckJobRow,
  items: IndexCheckItemRow[],
): IndexCheckJobDTO {
  return {
    id: job.id,
    status: job.status,
    provider: job.provider,
    totalCount: job.totalCount,
    doneCount: job.doneCount,
    createdAt: toIsoRequired(job.createdAt),
    updatedAt: toIsoRequired(job.updatedAt),
    items: items.map(mapIndexCheckItemToDTO),
  }
}
