import type { LanguageDTO } from '@seo/shared'
import type { LanguageRow } from '../db/schema.js'
import { toIsoRequired } from '../utils/dates.js'

export function mapLanguageToDTO(row: LanguageRow): LanguageDTO {
  return {
    id: row.id,
    name: row.name,
    code: row.code,
    priority: row.priority,
    main: row.main,
    active: row.active,
    createdAt: toIsoRequired(row.createdAt),
    updatedAt: toIsoRequired(row.updatedAt),
  }
}
