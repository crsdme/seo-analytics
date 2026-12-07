import {
  compareReferenceField,
  compareReferenceHash,
  computeTextCoverage,
  type SitePageDetailDTO,
  type SitePageDTO,
  type SitePageKeywordCheck,
  type SitePageKeywordDTO,
  type SitePageLinkedTextDocument,
  type PageGroupRef,
  type SitePageReferenceDTO,
  type SitePageSnapshotDTO,
  type SitemapImportJobDTO,
} from '@seo/shared'
import type {
  SitePageKeywordRow,
  SitePageReferenceRow,
  SitePageRow,
  SitePageSnapshotRow,
  SitemapImportJobRow,
  TextDocumentRow,
} from '../db/schema.js'
import { toIso, toIsoRequired } from '../utils/dates.js'

export type SitePageKeywordJoined = SitePageKeywordRow & {
  phrase: string
  locale: string | null
}

export type SitePageListRow = Omit<SitePageRow, 'textBrief' | 'textDraft' | 'textDraftUpdatedAt'> & {
  textBrief?: SitePageRow['textBrief']
  textDraft?: SitePageRow['textDraft']
  textDraftUpdatedAt?: SitePageRow['textDraftUpdatedAt']
  projectName?: string | null
  projectDomain?: string | null
  latestTitle?: string | null
  latestMetaDescription?: string | null
  latestH1?: string | null
  latestHttpStatus?: number | null
  latestTextHash?: string | null
  keywordCount?: number | null
  groups?: PageGroupRef[]
}

export function mapSitePageKeywordToDTO(row: SitePageKeywordJoined): SitePageKeywordDTO {
  return {
    id: row.id,
    sitePageId: row.sitePageId,
    keywordId: row.keywordId,
    phrase: row.phrase,
    locale: row.locale,
    sortOrder: row.sortOrder,
    createdAt: toIsoRequired(row.createdAt),
    updatedAt: toIsoRequired(row.updatedAt),
  }
}

export function mapSitePageSnapshotToDTO(row: SitePageSnapshotRow): SitePageSnapshotDTO {
  return {
    id: row.id,
    sitePageId: row.sitePageId,
    fetchedAt: toIsoRequired(row.fetchedAt),
    httpStatus: row.httpStatus,
    title: row.title,
    metaDescription: row.metaDescription,
    h1: row.h1,
    canonical: row.canonical,
    metaRobots: row.metaRobots,
    xRobotsTag: row.xRobotsTag,
    hreflang: row.hreflang ?? null,
    imagesSummary: row.imagesSummary ?? null,
    images: row.images ?? null,
    linksSummary: row.linksSummary ?? null,
    links: row.links ?? null,
    headingsSummary: row.headingsSummary ?? null,
    headings: row.headings ?? null,
    textHash: row.textHash,
    textExcerpt: row.textExcerpt,
    errorMessage: row.errorMessage,
  }
}

export function mapSitePageToDTO(row: SitePageListRow): SitePageDTO {
  return {
    id: row.id,
    projectId: row.projectId,
    projectName: row.projectName ?? null,
    projectDomain: row.projectDomain ?? null,
    url: row.url,
    path: row.path,
    source: row.source,
    groups: row.groups ?? [],
    archivedAt: toIso(row.archivedAt),
    lastAuditedAt: toIso(row.lastAuditedAt),
    latestTitle: row.latestTitle ?? null,
    latestMetaDescription: row.latestMetaDescription ?? null,
    latestH1: row.latestH1 ?? null,
    latestHttpStatus: row.latestHttpStatus ?? null,
    latestTextHash: row.latestTextHash ?? null,
    keywordCount: row.keywordCount ?? 0,
    createdAt: toIsoRequired(row.createdAt),
    updatedAt: toIsoRequired(row.updatedAt),
  }
}

export function buildKeywordChecks(
  keywords: SitePageKeywordJoined[],
  snapshot: SitePageSnapshotRow | null | undefined,
): SitePageKeywordCheck[] {
  const title = (snapshot?.title ?? '').toLowerCase()
  const h1 = (snapshot?.h1 ?? '').toLowerCase()
  const body = (snapshot?.textExcerpt ?? '').toLowerCase()
  return keywords.map(k => {
    const needle = k.phrase.toLowerCase()
    return {
      keywordId: k.id,
      phrase: k.phrase,
      inTitle: needle.length > 0 && title.includes(needle),
      inH1: needle.length > 0 && h1.includes(needle),
      inBody: needle.length > 0 && body.includes(needle),
    }
  })
}

export function mapSitePageReferenceToDTO(
  row: SitePageReferenceRow | null | undefined,
  snapshot: SitePageSnapshotRow | null | undefined,
): SitePageReferenceDTO | null {
  if (!row) return null
  const coverage = computeTextCoverage(row.referenceTextExcerpt, snapshot?.textExcerpt)
  return {
    expectedTitle: row.expectedTitle,
    expectedMetaDescription: row.expectedMetaDescription,
    expectedH1: row.expectedH1,
    referenceTextHash: row.referenceTextHash,
    referenceTextExcerpt: row.referenceTextExcerpt,
    metaSyncedAt: toIso(row.metaSyncedAt),
    textSyncedAt: toIso(row.textSyncedAt),
    metaError: row.metaError,
    textError: row.textError,
    titleMatch: compareReferenceField(row.expectedTitle, snapshot?.title),
    descriptionMatch: compareReferenceField(row.expectedMetaDescription, snapshot?.metaDescription),
    h1Match: compareReferenceField(row.expectedH1, snapshot?.h1),
    textMatch: coverage.match,
    textCoveragePct: coverage.coveragePct,
    textHashMatch: compareReferenceHash(row.referenceTextHash, snapshot?.textHash),
  }
}

export function mapLinkedTextDocumentToDTO(row: TextDocumentRow | null | undefined): SitePageLinkedTextDocument | null {
  if (!row) return null
  return {
    id: row.id,
    title: row.title,
    status: row.status,
    driveUrl: row.driveUrl,
    driveFileId: row.driveFileId,
    updatedAt: toIsoRequired(row.updatedAt),
  }
}

export function mapSitePageDetailToDTO(input: {
  page: SitePageListRow
  keywords: SitePageKeywordJoined[]
  latestSnapshot: SitePageSnapshotRow | null
  reference?: SitePageReferenceRow | null
  textDocument?: TextDocumentRow | null
}): SitePageDetailDTO {
  return {
    ...mapSitePageToDTO(input.page),
    keywords: input.keywords.map(mapSitePageKeywordToDTO),
    latestSnapshot: input.latestSnapshot ? mapSitePageSnapshotToDTO(input.latestSnapshot) : null,
    keywordChecks: buildKeywordChecks(input.keywords, input.latestSnapshot),
    reference: mapSitePageReferenceToDTO(input.reference, input.latestSnapshot),
    textDocument: mapLinkedTextDocumentToDTO(input.textDocument),
  }
}

export function mapSitemapImportJobToDTO(row: SitemapImportJobRow): SitemapImportJobDTO {
  return {
    id: row.id,
    projectId: row.projectId,
    status: row.status,
    sitemapUrl: row.sitemapUrl,
    totalCount: row.totalCount,
    doneCount: row.doneCount,
    importedCount: row.importedCount,
    errorMessage: row.errorMessage,
    createdAt: toIsoRequired(row.createdAt),
    updatedAt: toIsoRequired(row.updatedAt),
  }
}
