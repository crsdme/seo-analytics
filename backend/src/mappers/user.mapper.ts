import type { AuthUserDTO, UserDTO, UserProjectRef } from '@seo/shared'
import type { UserRow } from '../db/schema.js'
import type { UserAuthRow, UserListRow } from '../repositories/user.repository.js'
import { toIsoRequired } from '../utils/dates.js'

export function mapUserToAuthDTO(row: UserAuthRow): AuthUserDTO {
  return {
    id: row.id,
    login: row.login,
    name: row.name,
    permissions: row.permissions as AuthUserDTO['permissions'],
  }
}

export function mapUserToDTO(
  row: UserListRow | (UserRow & { roleName?: string | null }),
  projects: UserProjectRef[] = [],
): UserDTO {
  return {
    id: row.id,
    name: row.name,
    login: row.login,
    roleId: row.roleId,
    roleName: row.roleName ?? null,
    active: row.active,
    projectIds: projects.map(p => p.id),
    projects,
    createdAt: toIsoRequired(row.createdAt),
    updatedAt: toIsoRequired(row.updatedAt),
  }
}
