import type { KeywordDTO, KeywordSegmentRef } from '@seo/shared'
import type { KeywordRow } from '../db/schema.js'
import { toIsoRequired } from '../utils/dates.js'

export function mapKeywordToDTO(
  row: KeywordRow & {
    projectName?: string | null
    pageCount?: number | null
    segments?: KeywordSegmentRef[]
  },
): KeywordDTO {
  return {
    id: row.id,
    projectId: row.projectId,
    projectName: row.projectName ?? null,
    phrase: row.phrase,
    locale: row.locale,
    frequency: row.frequency,
    segments: row.segments ?? [],
    priority: row.priority,
    pageCount: row.pageCount ?? 0,
    createdAt: toIsoRequired(row.createdAt),
    updatedAt: toIsoRequired(row.updatedAt),
  }
}
