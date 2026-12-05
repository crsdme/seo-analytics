import { inArray, type SQL } from 'drizzle-orm'
import { projects } from '../db/schema.js'
import type { ProjectAccessScope } from '../services/project-access.service.js'

export type RepoProjectAccess = {
  all?: boolean
  projectIds?: string[]
}

export function toListAccess(scope: ProjectAccessScope): RepoProjectAccess {
  if (scope.mode === 'all') return { all: true }
  return { projectIds: scope.projectIds }
}

/** Append projects.id filter. Returns false when the query should short-circuit to empty. */
export function pushProjectAccess(
  conditions: SQL[],
  access: RepoProjectAccess,
): boolean {
  if (access.all) return true
  if (!access.projectIds || access.projectIds.length === 0) return false
  conditions.push(inArray(projects.id, access.projectIds))
  return true
}
