export const PERMISSIONS = [
  'project.get',
  'project.create',
  'project.edit',
  'project.remove',
  'link-category.get',
  'link-category.create',
  'link-category.edit',
  'link-category.remove',
  'link.get',
  'link.create',
  'link.edit',
  'link.remove',
  'link.check',
  'site-page.get',
  'site-page.create',
  'site-page.edit',
  'site-page.remove',
  'site-page.audit',
  'page-group.get',
  'page-group.create',
  'page-group.edit',
  'page-group.remove',
  'keyword.get',
  'keyword.create',
  'keyword.edit',
  'keyword.remove',
  'keyword-segment.get',
  'keyword-segment.create',
  'keyword-segment.edit',
  'keyword-segment.remove',
  'user.get',
  'user.create',
  'user.edit',
  'user.remove',
  'user-role.get',
  'user-role.create',
  'user-role.edit',
  'user-role.remove',
  'language.get',
  'language.create',
  'language.edit',
  'language.remove',
  'audit-log.get',
  'integration.google',
  'notification.get',
  'notification.edit',
  'text.check',
  'text.edit',
  'goal.get',
  'goal.create',
  'goal.edit',
  'goal.remove',
  'report.get',
  'report.create',
  'report.remove',
] as const


export type Permission = (typeof PERMISSIONS)[number]

export const ALL_PERMISSIONS: Permission[] = [...PERMISSIONS]

/** UI grouping for role permission checkboxes (by entity prefix). */
export const PERMISSION_GROUP_ORDER = [
  'project',
  'link-category',
  'link',
  'site-page',
  'page-group',
  'keyword',
  'keyword-segment',
  'user',
  'user-role',
  'language',
  'audit-log',
  'integration',
  'notification',
  'text',
  'goal',
  'report',
] as const

export type PermissionGroupId = (typeof PERMISSION_GROUP_ORDER)[number]

export type PermissionGroup = {
  id: PermissionGroupId | 'other'
  permissions: Permission[]
}

export function groupPermissions(permissions: readonly Permission[] = PERMISSIONS): PermissionGroup[] {
  const buckets = new Map<string, Permission[]>()
  for (const permission of permissions) {
    const prefix = permission.split('.')[0] ?? 'other'
    const list = buckets.get(prefix) ?? []
    list.push(permission)
    buckets.set(prefix, list)
  }
  const groups: PermissionGroup[] = []
  for (const id of PERMISSION_GROUP_ORDER) {
    const list = buckets.get(id)
    if (list?.length) groups.push({ id, permissions: list })
    buckets.delete(id)
  }
  for (const [id, list] of buckets) {
    if (list.length) groups.push({ id: id as PermissionGroup['id'], permissions: list })
  }
  return groups
}

export function hasPermission(userPermissions: string[], required: Permission | string): boolean {
  return userPermissions.includes(required) || userPermissions.includes('other.admin')
}
