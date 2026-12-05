import {
  parseReferenceMetaFromSheet,
  parseReferenceMetaFromText,
  sheetRowsToText,
} from '@seo/shared'
import { and, desc, eq, inArray } from 'drizzle-orm'
import {
  db,
  driveAttachments,
  googleConnections,
  projects,
  sitePageReferences,
  sitePages,
} from '../db/client.js'
import { exportText, GOOGLE_SHEET_MIME } from '../integrations/google/drive.js'
import { DRIVE_SCOPE } from '../integrations/google/oauth.js'
import { readSheetRange } from '../integrations/google/sheets.js'
import { maybeEmitPageReferenceMismatch } from '../lib/notifications.js'
import { hashReferenceText } from '../lib/parse-reference-hash.js'

type Attachment = typeof driveAttachments.$inferSelect
type ReferenceValues = typeof sitePageReferences.$inferInsert

async function resolveConnectionId(
  ownerId: string,
  projectConnectionId: string | null,
): Promise<string | null> {
  if (projectConnectionId) return projectConnectionId
  const rows = await db
    .select()
    .from(googleConnections)
    .where(eq(googleConnections.userId, ownerId))
    .orderBy(googleConnections.createdAt)
  const match = rows.find(r => (r.scopes ?? []).includes(DRIVE_SCOPE))
  return match?.id ?? null
}

function errMessage(err: unknown): string {
  return err instanceof Error && err.message ? err.message : 'Google request failed'
}

async function readAttachment(connectionId: string, att: Attachment) {
  if (att.mimeType === GOOGLE_SHEET_MIME) {
    const rows = await readSheetRange(connectionId, att.driveFileId)
    return { kind: 'sheet' as const, rows, text: sheetRowsToText(rows) }
  }
  const text = await exportText(connectionId, att.driveFileId, att.mimeType)
  return { kind: 'text' as const, text }
}

export async function processSitePageReferenceSync(sitePageId: string): Promise<void> {
  const page = (await db.select().from(sitePages).where(eq(sitePages.id, sitePageId)).limit(1))[0]
  if (!page) {
    console.warn(`Site page ${sitePageId} not found`)
    return
  }
  const project = (await db.select().from(projects).where(eq(projects.id, page.projectId)).limit(1))[0]
  if (!project) {
    console.warn(`Project ${page.projectId} not found for site page ${sitePageId}`)
    return
  }

  const attachments = await db
    .select()
    .from(driveAttachments)
    .where(and(
      eq(driveAttachments.entityType, 'site-page'),
      eq(driveAttachments.entityId, sitePageId),
      inArray(driveAttachments.role, ['meta_source', 'text_source']),
    ))
    .orderBy(desc(driveAttachments.updatedAt))

  let metaAtt = attachments.find(a => a.role === 'meta_source') ?? null
  const textAtt = attachments.find(a => a.role === 'text_source') ?? null

  // Compact meta: one Sheet attached at project level for all pages
  if (!metaAtt) {
    const projectMeta = await db
      .select()
      .from(driveAttachments)
      .where(and(
        eq(driveAttachments.projectId, page.projectId),
        eq(driveAttachments.entityType, 'project'),
        eq(driveAttachments.entityId, page.projectId),
        eq(driveAttachments.role, 'meta_source'),
      ))
      .orderBy(desc(driveAttachments.updatedAt))
      .limit(1)
    metaAtt = projectMeta[0] ?? null
  }

  const now = new Date()
  const values: ReferenceValues = { sitePageId, updatedAt: now }

  const clearMeta = (error: string) => {
    values.expectedTitle = null
    values.expectedMetaDescription = null
    values.expectedH1 = null
    values.metaError = error
    values.metaSyncedAt = now
  }
  const clearText = (error: string) => {
    values.referenceTextHash = null
    values.referenceTextExcerpt = null
    values.textError = error
    values.textSyncedAt = now
  }

  const connectionId = (metaAtt || textAtt)
    ? await resolveConnectionId(project.ownerId, project.googleConnectionId)
    : null

  if (!metaAtt) clearMeta('No meta_source attachment')
  if (!textAtt) clearText('No text_source attachment')

  if ((metaAtt || textAtt) && !connectionId) {
    const msg = 'No Google connection with Drive access'
    if (metaAtt) clearMeta(msg)
    if (textAtt) clearText(msg)
  }
  else if (connectionId) {
    if (metaAtt) {
      try {
        const data = await readAttachment(connectionId, metaAtt)
        const meta = data.kind === 'sheet'
          ? parseReferenceMetaFromSheet(data.rows, page.url, page.path)
          : parseReferenceMetaFromText(data.text)
        values.expectedTitle = meta.title
        values.expectedMetaDescription = meta.metaDescription
        values.expectedH1 = meta.h1
        values.metaError = null
        values.metaSyncedAt = now
      }
      catch (err) {
        values.metaError = errMessage(err)
        values.metaSyncedAt = now
      }
    }
    if (textAtt) {
      try {
        const data = await readAttachment(connectionId, textAtt)
        const { hash, excerpt } = hashReferenceText(data.text)
        values.referenceTextHash = hash
        values.referenceTextExcerpt = excerpt
        values.textError = null
        values.textSyncedAt = now
      }
      catch (err) {
        values.textError = errMessage(err)
        values.textSyncedAt = now
      }
    }
  }

  const { sitePageId: _id, ...set } = values
  await db
    .insert(sitePageReferences)
    .values(values)
    .onConflictDoUpdate({ target: sitePageReferences.sitePageId, set })

  await maybeEmitPageReferenceMismatch(sitePageId)
}
