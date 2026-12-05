import { hasPermission } from '@seo/shared'
import * as projectMemberRepo from '../repositories/project-member.repository.js'
import * as projectRepo from '../repositories/project.repository.js'
import * as userRepo from '../repositories/user.repository.js'
import { ForbiddenError, NotFoundError } from '../utils/errors.js'
import type { ProjectRow } from '../db/schema.js'

export type ProjectAccessScope =
  | { mode: 'all' }
  | { mode: 'ids'; projectIds: string[] }

export async function isAdminUser(userId: string): Promise<boolean> {
  const user = await userRepo.findUserById(userId)
  if (!user || !user.active || user.roleActive === false) return false
  return hasPermission(user.permissions ?? [], 'other.admin')
}

export async function resolveAccessScope(userId: string): Promise<ProjectAccessScope> {
  if (await isAdminUser(userId)) return { mode: 'all' }
  const owned = await projectRepo.listAllProjectsByOwner(userId)
  const memberIds = await projectMemberRepo.listProjectIdsForUser(userId)
  const projectIds = [...new Set([...owned.map(p => p.id), ...memberIds])]
  return { mode: 'ids', projectIds }
}

export async function assertProjectAccess(
  projectId: string,
  userId: string,
): Promise<ProjectRow> {
  const project = await projectRepo.findProjectById(projectId)
  if (!project) throw new NotFoundError('Project not found')
  if (project.ownerId === userId) return project
  if (await isAdminUser(userId)) return project
  if (await projectMemberRepo.isProjectMember(projectId, userId)) return project
  throw new ForbiddenError()
}

/** Owner or admin may delete a project; members cannot. */
export async function assertProjectOwnerOrAdmin(
  projectId: string,
  userId: string,
): Promise<ProjectRow> {
  const project = await projectRepo.findProjectById(projectId)
  if (!project) throw new NotFoundError('Project not found')
  if (project.ownerId === userId) return project
  if (await isAdminUser(userId)) return project
  throw new ForbiddenError()
}

export async function resolveNotificationRecipients(project: ProjectRow): Promise<string[]> {
  const members = await projectMemberRepo.listMemberUserIds(project.id)
  return [...new Set([project.ownerId, ...members])]
}

export async function assertAssignableProjectIds(
  actorUserId: string,
  projectIds: string[],
): Promise<void> {
  if (projectIds.length === 0) return
  const unique = [...new Set(projectIds)]
  const admin = await isAdminUser(actorUserId)
  const allowed = await projectMemberRepo.listAssignableProjects({
    all: admin,
    ownerId: admin ? undefined : actorUserId,
  })
  const allowedSet = new Set(allowed.map(p => p.id))
  for (const id of unique) {
    if (!allowedSet.has(id)) throw new ForbiddenError()
  }
}
