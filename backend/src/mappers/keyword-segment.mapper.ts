import type { KeywordSegmentDTO } from '@seo/shared'
import type { KeywordSegmentRow } from '../db/schema.js'
import { toIsoRequired } from '../utils/dates.js'

export function mapKeywordSegmentToDTO(
  row: KeywordSegmentRow & { projectName?: string | null },
): KeywordSegmentDTO {
  return {
    id: row.id,
    projectId: row.projectId,
    projectName: row.projectName ?? null,
    name: row.name,
    color: row.color,
    createdAt: toIsoRequired(row.createdAt),
    updatedAt: toIsoRequired(row.updatedAt),
  }
}
