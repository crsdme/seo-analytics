import { and, eq, inArray } from 'drizzle-orm'
import { db } from '../db/client.js'
import {
  projectMembers,
  projects,
  type ProjectMemberRow,
  type ProjectRow,
} from '../db/schema.js'

export async function listProjectIdsForUser(userId: string): Promise<string[]> {
  const rows = await db
    .select({ projectId: projectMembers.projectId })
    .from(projectMembers)
    .where(eq(projectMembers.userId, userId))
  return rows.map(r => r.projectId)
}

export async function listMemberUserIds(projectId: string): Promise<string[]> {
  const rows = await db
    .select({ userId: projectMembers.userId })
    .from(projectMembers)
    .where(eq(projectMembers.projectId, projectId))
  return rows.map(r => r.userId)
}

export async function listMembersByUserIds(
  userIds: string[],
): Promise<Array<{ userId: string; projectId: string; projectName: string }>> {
  if (userIds.length === 0) return []
  const rows = await db
    .select({
      userId: projectMembers.userId,
      projectId: projectMembers.projectId,
      projectName: projects.name,
    })
    .from(projectMembers)
    .innerJoin(projects, eq(projectMembers.projectId, projects.id))
    .where(inArray(projectMembers.userId, userIds))
  return rows
}

export async function isProjectMember(projectId: string, userId: string): Promise<boolean> {
  const rows = await db
    .select({ id: projectMembers.id })
    .from(projectMembers)
    .where(and(eq(projectMembers.projectId, projectId), eq(projectMembers.userId, userId)))
    .limit(1)
  return Boolean(rows[0])
}

export async function replaceUserMemberships(
  userId: string,
  projectIds: string[],
): Promise<ProjectMemberRow[]> {
  await db.delete(projectMembers).where(eq(projectMembers.userId, userId))
  if (projectIds.length === 0) return []
  const now = new Date()
  return db
    .insert(projectMembers)
    .values(projectIds.map(projectId => ({
      userId,
      projectId,
      createdAt: now,
      updatedAt: now,
    })))
    .returning()
}

export async function listAssignableProjects(params: {
  all: boolean
  ownerId?: string
}): Promise<Array<Pick<ProjectRow, 'id' | 'name' | 'domain'>>> {
  if (params.all) {
    return db
      .select({ id: projects.id, name: projects.name, domain: projects.domain })
      .from(projects)
      .orderBy(projects.name)
  }
  if (!params.ownerId) return []
  return db
    .select({ id: projects.id, name: projects.name, domain: projects.domain })
    .from(projects)
    .where(eq(projects.ownerId, params.ownerId))
    .orderBy(projects.name)
}
