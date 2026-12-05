import type { PageGroupDTO } from '@seo/shared'
import type { PageGroupRow } from '../db/schema.js'
import { toIsoRequired } from '../utils/dates.js'

export function mapPageGroupToDTO(
  row: PageGroupRow & { projectName?: string | null },
): PageGroupDTO {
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
