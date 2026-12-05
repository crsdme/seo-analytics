import type { LinkCategoryDTO } from '@seo/shared'
import type { LinkCategoryRow } from '../db/schema.js'
import { toIsoRequired } from '../utils/dates.js'

export function mapLinkCategoryToDTO(
  row: LinkCategoryRow & { projectName?: string | null },
): LinkCategoryDTO {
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
