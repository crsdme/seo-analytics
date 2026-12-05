import type { AuthPermission, UserRoleDTO } from '@seo/shared'
import type { UserRoleRow } from '../db/schema.js'
import { toIsoRequired } from '../utils/dates.js'

export function mapUserRoleToDTO(row: UserRoleRow): UserRoleDTO {
  return {
    id: row.id,
    name: row.name,
    permissions: row.permissions as AuthPermission[],
    active: row.active,
    createdAt: toIsoRequired(row.createdAt),
    updatedAt: toIsoRequired(row.updatedAt),
  }
}
