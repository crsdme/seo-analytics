import type { ProjectDTO } from '@seo/shared'
import type { ProjectRow } from '../db/schema.js'
import { toIsoRequired } from '../utils/dates.js'

export function mapProjectToDTO(row: ProjectRow): ProjectDTO {
  return {
    id: row.id,
    name: row.name,
    domain: row.domain,
    priority: row.priority,
    gscPropertyUri: row.gscPropertyUri ?? null,
    gaPropertyId: row.gaPropertyId ?? null,
    driveFolderId: row.driveFolderId ?? null,
    contentSelector: row.contentSelector ?? null,
    masterSheetId: row.masterSheetId ?? null,
    googleConnectionId: row.googleConnectionId ?? null,
    createdAt: toIsoRequired(row.createdAt),
    updatedAt: toIsoRequired(row.updatedAt),
  }
}
