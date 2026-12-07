import {
  textBriefSchema,
  textEditorPrefsSchema,
  type TextDocumentDTO,
  type TextDocumentListItem,
  type TextDocumentRevisionDTO,
  type TextDocumentSource,
} from '@seo/shared'
import type { TextDocumentRevisionRow, TextDocumentRow } from '../db/schema.js'
import { toIsoRequired } from '../utils/dates.js'

function mapSources(raw: unknown): TextDocumentSource[] {
  if (!Array.isArray(raw)) return []
  return raw.map((s, i) => {
    const row = s as Record<string, unknown>
    return {
      id: typeof row.id === 'string' ? row.id : `src-${i}`,
      kind: row.kind === 'url' ? 'url' : 'paste',
      label: typeof row.label === 'string' ? row.label : '',
      url: typeof row.url === 'string' ? row.url : null,
      text: typeof row.text === 'string' ? row.text : '',
      createdAt: typeof row.createdAt === 'string' ? row.createdAt : undefined,
    }
  })
}

export function mapTextDocumentToDTO(row: TextDocumentRow): TextDocumentDTO {
  const briefParsed = textBriefSchema.safeParse(row.brief ?? {})
  const prefsParsed = textEditorPrefsSchema.safeParse(row.editorPrefs ?? {})
  return {
    id: row.id,
    projectId: row.projectId,
    sitePageId: row.sitePageId,
    title: row.title,
    status: row.status,
    brief: briefParsed.success
      ? briefParsed.data
      : textBriefSchema.parse({}),
    tzMarkdown: row.tzMarkdown ?? '',
    bodyMarkdown: row.bodyMarkdown ?? '',
    metaTitle: row.metaTitle ?? '',
    metaDescription: row.metaDescription ?? '',
    slug: row.slug ?? '',
    editorPrefs: prefsParsed.success
      ? prefsParsed.data
      : { width: 'comfortable', fontSize: 17, lineHeight: 1.8 },
    sources: mapSources(row.sources),
    driveFileId: row.driveFileId,
    driveUrl: row.driveUrl,
    createdAt: toIsoRequired(row.createdAt),
    updatedAt: toIsoRequired(row.updatedAt),
  }
}

export function mapTextDocumentListItem(row: TextDocumentRow): TextDocumentListItem {
  return {
    id: row.id,
    projectId: row.projectId,
    sitePageId: row.sitePageId,
    title: row.title,
    status: row.status,
    updatedAt: toIsoRequired(row.updatedAt),
  }
}

export function mapTextRevisionToDTO(row: TextDocumentRevisionRow): TextDocumentRevisionDTO {
  return {
    id: row.id,
    documentId: row.documentId,
    title: row.title,
    status: row.status,
    tzMarkdown: row.tzMarkdown ?? '',
    bodyMarkdown: row.bodyMarkdown ?? '',
    metaTitle: row.metaTitle ?? '',
    metaDescription: row.metaDescription ?? '',
    slug: row.slug ?? '',
    createdBy: row.createdBy,
    createdAt: toIsoRequired(row.createdAt),
  }
}
