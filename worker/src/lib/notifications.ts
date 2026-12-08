import {
  compareReferenceField,
  computeTextCoverage,
  type NotificationType,
} from '@seo/shared'
import { and, desc, eq, inArray } from 'drizzle-orm'
import {
  db,
  notificationPreferences,
  notifications,
  projectMembers,
  projects,
  sitePageReferences,
  sitePageSnapshots,
  sitePages,
} from '../db/client.js'

async function resolveRecipients(projectId: string, ownerId: string): Promise<string[]> {
  const members = await db
    .select({ userId: projectMembers.userId })
    .from(projectMembers)
    .where(eq(projectMembers.projectId, projectId))
  return [...new Set([ownerId, ...members.map(m => m.userId)])]
}

async function filterByPrefs(userIds: string[], type: NotificationType): Promise<string[]> {
  if (userIds.length === 0) return []
  const disabled = await db
    .select({ userId: notificationPreferences.userId })
    .from(notificationPreferences)
    .where(and(
      inArray(notificationPreferences.userId, userIds),
      eq(notificationPreferences.type, type),
      eq(notificationPreferences.enabled, false),
    ))
  const blocked = new Set(disabled.map(r => r.userId))
  return userIds.filter(id => !blocked.has(id))
}

export async function emitNotifications(params: {
  type: NotificationType
  projectId: string
  ownerId: string
  entityType: 'link' | 'site-page' | 'goal'
  entityId: string
  title: string
  body?: string | null
  href: string
}) {
  const recipients = await filterByPrefs(
    await resolveRecipients(params.projectId, params.ownerId),
    params.type,
  )
  if (recipients.length === 0) return
  const now = new Date()
  await db.insert(notifications).values(recipients.map(userId => ({
    userId,
    type: params.type,
    projectId: params.projectId,
    entityType: params.entityType,
    entityId: params.entityId,
    title: params.title,
    body: params.body ?? null,
    href: params.href,
    createdAt: now,
  })))
}

type SnapshotLike = {
  title: string | null
  metaDescription: string | null
  h1: string | null
  textExcerpt: string | null
}

type ReferenceLike = {
  expectedTitle: string | null
  expectedMetaDescription: string | null
  expectedH1: string | null
  referenceTextExcerpt: string | null
}

export function referenceHasMismatch(
  reference: ReferenceLike | null | undefined,
  snapshot: SnapshotLike | null | undefined,
): boolean {
  if (!reference || !snapshot) return false
  const flags = [
    compareReferenceField(reference.expectedTitle, snapshot.title),
    compareReferenceField(reference.expectedMetaDescription, snapshot.metaDescription),
    compareReferenceField(reference.expectedH1, snapshot.h1),
    computeTextCoverage(reference.referenceTextExcerpt, snapshot.textExcerpt).match,
  ]
  return flags.some(v => v === false)
}

export async function maybeEmitPageReferenceMismatch(sitePageId: string) {
  const page = (await db.select().from(sitePages).where(eq(sitePages.id, sitePageId)).limit(1))[0]
  if (!page) return
  const project = (await db.select().from(projects).where(eq(projects.id, page.projectId)).limit(1))[0]
  if (!project) return

  const reference = (
    await db.select().from(sitePageReferences).where(eq(sitePageReferences.sitePageId, sitePageId)).limit(1)
  )[0]
  if (!reference) return

  const snaps = await db
    .select()
    .from(sitePageSnapshots)
    .where(eq(sitePageSnapshots.sitePageId, sitePageId))
    .orderBy(desc(sitePageSnapshots.fetchedAt))
    .limit(2)

  const current = snaps[0]
  const previous = snaps[1]
  if (!current) return

  const nowMismatch = referenceHasMismatch(reference, current)
  if (!nowMismatch) return

  const wasHealthy = !previous || !referenceHasMismatch(reference, previous)
  if (!wasHealthy) return

  await emitNotifications({
    type: 'page.reference_mismatch',
    projectId: project.id,
    ownerId: project.ownerId,
    entityType: 'site-page',
    entityId: page.id,
    title: `Эталон не совпадает: ${page.path || page.url}`,
    body: page.url,
    href: `/site-pages/${page.id}`,
  })
}
