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
] as const


export type Permission = (typeof PERMISSIONS)[number]

export const ALL_PERMISSIONS: Permission[] = [...PERMISSIONS]

export function hasPermission(userPermissions: string[], required: Permission | string): boolean {
  return userPermissions.includes(required) || userPermissions.includes('other.admin')
}
