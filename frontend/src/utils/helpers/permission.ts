import { hasPermission as sharedHasPermission, type Permission } from '@seo/shared'

export function hasPermission(
  permissions: string[] = [],
  required: string | string[],
): boolean {
  if (permissions.includes('other.admin'))
    return true

  if (Array.isArray(required))
    return required.some(permission =>
      sharedHasPermission(permissions, permission as Permission)
      || permissions.includes(permission),
    )

  return sharedHasPermission(permissions, required as Permission)
    || permissions.includes(required)
}
