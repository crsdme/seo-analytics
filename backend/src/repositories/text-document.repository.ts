import { and, desc, eq, isNull } from 'drizzle-orm'
import { db } from '../db/client.js'
import {
  textDocumentRevisions,
  textDocuments,
  type TextDocumentInsert,
  type TextDocumentRevisionInsert,
  type TextDocumentRevisionRow,
  type TextDocumentRow,
} from '../db/schema.js'

export async function listByProject(projectId: string): Promise<TextDocumentRow[]> {
  return db
    .select()
    .from(textDocuments)
    .where(eq(textDocuments.projectId, projectId))
    .orderBy(desc(textDocuments.updatedAt))
}

export async function findById(id: string): Promise<TextDocumentRow | undefined> {
  const rows = await db.select().from(textDocuments).where(eq(textDocuments.id, id)).limit(1)
  return rows[0]
}

export async function findBySitePageId(sitePageId: string): Promise<TextDocumentRow | undefined> {
  const rows = await db
    .select()
    .from(textDocuments)
    .where(eq(textDocuments.sitePageId, sitePageId))
    .limit(1)
  return rows[0]
}

export async function create(data: TextDocumentInsert): Promise<TextDocumentRow> {
  const rows = await db.insert(textDocuments).values(data).returning()
  return rows[0]!
}

export async function update(
  id: string,
  data: Partial<TextDocumentInsert>,
): Promise<TextDocumentRow | undefined> {
  const rows = await db.update(textDocuments).set(data).where(eq(textDocuments.id, id)).returning()
  return rows[0]
}

export async function createRevision(data: TextDocumentRevisionInsert): Promise<TextDocumentRevisionRow> {
  const rows = await db.insert(textDocumentRevisions).values(data).returning()
  return rows[0]!
}

export async function listRevisions(documentId: string): Promise<TextDocumentRevisionRow[]> {
  return db
    .select()
    .from(textDocumentRevisions)
    .where(eq(textDocumentRevisions.documentId, documentId))
    .orderBy(desc(textDocumentRevisions.createdAt))
    .limit(50)
}

export async function findRevision(
  documentId: string,
  revisionId: string,
): Promise<TextDocumentRevisionRow | undefined> {
  const rows = await db
    .select()
    .from(textDocumentRevisions)
    .where(
      and(
        eq(textDocumentRevisions.documentId, documentId),
        eq(textDocumentRevisions.id, revisionId),
      ),
    )
    .limit(1)
  return rows[0]
}

export async function findOrphanProjectDocs(projectId: string): Promise<TextDocumentRow[]> {
  return db
    .select()
    .from(textDocuments)
    .where(and(eq(textDocuments.projectId, projectId), isNull(textDocuments.sitePageId)))
}
