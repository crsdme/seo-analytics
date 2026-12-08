import { z } from 'zod'
import { paginationQuerySchema, paginatedMetaSchema } from '../common/pagination.js'
import {
  gscOverviewSummarySchema,
  gscPeriodSchema,
  type GscPeriod,
} from './gsc.js'
import { gaOverviewSummarySchema } from './analytics.js'
import { linkDTOSchema } from './link.js'
import { textDocumentStatusSchema } from './text-studio.js'

export const sitePageSourceSchema = z.enum(['sitemap', 'manual'])
export type SitePageSource = z.infer<typeof sitePageSourceSchema>

export const sitemapImportJobStatusSchema = z.enum(['pending', 'running', 'done', 'error'])
export type SitemapImportJobStatus = z.infer<typeof sitemapImportJobStatusSchema>

/** Attach row: SitePage ↔ Keyword catalog. `phrase`/`locale` come from the catalog join. */
export const sitePageKeywordDTOSchema = z.object({
  id: z.string().uuid(),
  sitePageId: z.string().uuid(),
  keywordId: z.string().uuid(),
  phrase: z.string().min(1),
  locale: z.string().nullable(),
  sortOrder: z.number().int(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
})

export type SitePageKeywordDTO = z.infer<typeof sitePageKeywordDTOSchema>

export const sitePageKeywordCheckSchema = z.object({
  keywordId: z.string().uuid(),
  phrase: z.string(),
  inTitle: z.boolean(),
  inH1: z.boolean(),
  inBody: z.boolean(),
})

export type SitePageKeywordCheck = z.infer<typeof sitePageKeywordCheckSchema>

export const sitePageHreflangSchema = z.object({
  lang: z.string(),
  href: z.string(),
})
export type SitePageHreflang = z.infer<typeof sitePageHreflangSchema>

export const sitePageImageSchema = z.object({
  src: z.string(),
  alt: z.string().nullable(),
  hasAlt: z.boolean(),
  width: z.number().int().nullable(),
  height: z.number().int().nullable(),
  bytes: z.number().int().nullable(),
})
export type SitePageImage = z.infer<typeof sitePageImageSchema>

export const sitePageImagesSummarySchema = z.object({
  total: z.number().int(),
  withAlt: z.number().int(),
  withoutAlt: z.number().int(),
})
export type SitePageImagesSummary = z.infer<typeof sitePageImagesSummarySchema>

export const sitePageOutgoingLinkSchema = z.object({
  href: z.string(),
  anchor: z.string(),
  type: z.enum(['internal', 'external']),
  rel: z.array(z.string()),
  isDofollow: z.boolean(),
  isDuplicate: z.boolean(),
})
export type SitePageOutgoingLink = z.infer<typeof sitePageOutgoingLinkSchema>

export const sitePageLinksSummarySchema = z.object({
  total: z.number().int(),
  internal: z.number().int(),
  external: z.number().int(),
  dofollow: z.number().int(),
  nofollow: z.number().int(),
  duplicate: z.number().int(),
})
export type SitePageLinksSummary = z.infer<typeof sitePageLinksSummarySchema>

export const sitePageHeadingSchema = z.object({
  level: z.number().int().min(1).max(6),
  text: z.string(),
})
export type SitePageHeading = z.infer<typeof sitePageHeadingSchema>

export const sitePageHeadingsSummarySchema = z.object({
  h1: z.number().int(),
  h2: z.number().int(),
  h3: z.number().int(),
  h4: z.number().int(),
  h5: z.number().int(),
  h6: z.number().int(),
})
export type SitePageHeadingsSummary = z.infer<typeof sitePageHeadingsSummarySchema>

export const sitePageSnapshotDTOSchema = z.object({
  id: z.string().uuid(),
  sitePageId: z.string().uuid(),
  fetchedAt: z.string().datetime(),
  httpStatus: z.number().int().nullable(),
  title: z.string().nullable(),
  metaDescription: z.string().nullable(),
  h1: z.string().nullable(),
  canonical: z.string().nullable(),
  metaRobots: z.string().nullable(),
  xRobotsTag: z.string().nullable(),
  hreflang: z.array(sitePageHreflangSchema).nullable(),
  imagesSummary: sitePageImagesSummarySchema.nullable(),
  images: z.array(sitePageImageSchema).nullable(),
  linksSummary: sitePageLinksSummarySchema.nullable(),
  links: z.array(sitePageOutgoingLinkSchema).nullable(),
  headingsSummary: sitePageHeadingsSummarySchema.nullable(),
  headings: z.array(sitePageHeadingSchema).nullable(),
  textHash: z.string().nullable(),
  textExcerpt: z.string().nullable(),
  errorMessage: z.string().nullable(),
})

export type SitePageSnapshotDTO = z.infer<typeof sitePageSnapshotDTOSchema>

export const pageGroupRefSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional().default('#64748b'),
})

export type PageGroupRef = z.infer<typeof pageGroupRefSchema>

/** @deprecated Use pageGroupRefSchema */
export const sitePageSegmentRefSchema = pageGroupRefSchema
/** @deprecated Use PageGroupRef */
export type SitePageSegmentRef = PageGroupRef

export const sitePageDTOSchema = z.object({
  id: z.string().uuid(),
  projectId: z.string().uuid(),
  projectName: z.string().nullable().optional(),
  projectDomain: z.string().nullable().optional(),
  url: z.string().url(),
  path: z.string().min(1),
  source: sitePageSourceSchema,
  groups: z.array(pageGroupRefSchema).default([]),
  archivedAt: z.string().datetime().nullable(),
  lastAuditedAt: z.string().datetime().nullable(),
  latestTitle: z.string().nullable().optional(),
  latestMetaDescription: z.string().nullable().optional(),
  latestH1: z.string().nullable().optional(),
  latestHttpStatus: z.number().int().nullable().optional(),
  latestTextHash: z.string().nullable().optional(),
  keywordCount: z.number().int().optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
})

export type SitePageDTO = z.infer<typeof sitePageDTOSchema>

/**
 * Expected meta/text pulled from Drive `meta_source` / `text_source` attachments.
 * Match flags: true/false when both sides present; null when either side missing.
 */
export const sitePageReferenceDTOSchema = z.object({
  expectedTitle: z.string().nullable(),
  expectedMetaDescription: z.string().nullable(),
  expectedH1: z.string().nullable(),
  referenceTextHash: z.string().nullable(),
  referenceTextExcerpt: z.string().nullable(),
  metaSyncedAt: z.string().datetime().nullable(),
  textSyncedAt: z.string().datetime().nullable(),
  metaError: z.string().nullable(),
  textError: z.string().nullable(),
  titleMatch: z.boolean().nullable(),
  descriptionMatch: z.boolean().nullable(),
  h1Match: z.boolean().nullable(),
  /** Coverage match: collapsed expected contained in live body/scoped text. */
  textMatch: z.boolean().nullable(),
  /** 0–100 coverage of expected vs live; null when either side missing. */
  textCoveragePct: z.number().min(0).max(100).nullable(),
  /** Secondary: SHA-256 equality (meaningful when content selector scopes live text). */
  textHashMatch: z.boolean().nullable(),
})

export type SitePageReferenceDTO = z.infer<typeof sitePageReferenceDTOSchema>

/** Linked Text Editor document for Content ↔ Text Editor workflow. */
export const sitePageLinkedTextDocumentSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  status: textDocumentStatusSchema,
  driveUrl: z.string().nullable(),
  driveFileId: z.string().nullable(),
  updatedAt: z.string().datetime(),
})
export type SitePageLinkedTextDocument = z.infer<typeof sitePageLinkedTextDocumentSchema>

export const sitePageDetailDTOSchema = sitePageDTOSchema.extend({
  keywords: z.array(sitePageKeywordDTOSchema),
  latestSnapshot: sitePageSnapshotDTOSchema.nullable(),
  keywordChecks: z.array(sitePageKeywordCheckSchema),
  reference: sitePageReferenceDTOSchema.nullable(),
  textDocument: sitePageLinkedTextDocumentSchema.nullable(),
})

export type SitePageDetailDTO = z.infer<typeof sitePageDetailDTOSchema>

export const sitemapImportJobDTOSchema = z.object({
  id: z.string().uuid(),
  projectId: z.string().uuid(),
  status: sitemapImportJobStatusSchema,
  sitemapUrl: z.string().nullable(),
  totalCount: z.number().int(),
  doneCount: z.number().int(),
  importedCount: z.number().int(),
  errorMessage: z.string().nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
})

export type SitemapImportJobDTO = z.infer<typeof sitemapImportJobDTOSchema>

export const getSitePagesQuerySchema = paginationQuerySchema.extend({
  projectId: z.string().uuid().optional(),
  groupId: z.string().uuid().optional(),
  withoutGroup: z
    .enum(['true', 'false'])
    .optional()
    .transform(v => (v === undefined ? undefined : v === 'true')),
  neverAudited: z
    .enum(['true', 'false'])
    .optional()
    .transform(v => (v === undefined ? undefined : v === 'true')),
  archived: z.enum(['active', 'archived', 'all']).optional().default('active'),
  source: sitePageSourceSchema.optional(),
  search: z.string().optional(),
})

export type GetSitePagesQuery = z.input<typeof getSitePagesQuerySchema>
export type GetSitePagesPayload = z.output<typeof getSitePagesQuerySchema>

export const getSitePagesResponseSchema = z.object({
  items: z.array(sitePageDTOSchema),
  meta: paginatedMetaSchema,
})

export type GetSitePagesResponse = z.infer<typeof getSitePagesResponseSchema>

export const getSitePageQuerySchema = z.object({
  id: z.string().uuid(),
})

export type GetSitePageQuery = z.input<typeof getSitePageQuerySchema>
export type GetSitePagePayload = z.output<typeof getSitePageQuerySchema>

export const createSitePageBodySchema = z.object({
  projectId: z.string().uuid({ message: 'Выберите проект' }),
  url: z.string().url({ message: 'Некорректный URL' }),
  groupIds: z.array(z.string().uuid()).optional().default([]),
})

export type CreateSitePageQuery = z.input<typeof createSitePageBodySchema>
export type CreateSitePagePayload = z.output<typeof createSitePageBodySchema>

export const editSitePageBodySchema = z.object({
  id: z.string().uuid(),
  groupIds: z.array(z.string().uuid()).optional(),
  url: z.string().url({ message: 'Некорректный URL' }).optional(),
})

export type EditSitePageQuery = z.input<typeof editSitePageBodySchema>
export type EditSitePagePayload = z.output<typeof editSitePageBodySchema>

export const removeSitePageBodySchema = z.object({
  ids: z.array(z.string().uuid()).min(1),
})

export type RemoveSitePagePayload = z.output<typeof removeSitePageBodySchema>

export const assignSitePageGroupsBodySchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(500),
  groupIds: z.array(z.string().uuid()).min(1),
  mode: z.enum(['add', 'set', 'remove']),
})

export type AssignSitePageGroupsPayload = z.output<typeof assignSitePageGroupsBodySchema>

/** @deprecated Use assignSitePageGroupsBodySchema */
export const assignSitePageSegmentsBodySchema = assignSitePageGroupsBodySchema
/** @deprecated Use AssignSitePageGroupsPayload */
export type AssignSitePageSegmentsPayload = AssignSitePageGroupsPayload

export const restoreSitePagesBodySchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(500),
})

export type RestoreSitePagesPayload = z.output<typeof restoreSitePagesBodySchema>

export const archiveSitePagesBodySchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(500),
})

export type ArchiveSitePagesPayload = z.output<typeof archiveSitePagesBodySchema>

export const importSitemapBodySchema = z.object({
  projectId: z.string().uuid({ message: 'Выберите проект' }),
  sitemapUrl: z.string().url({ message: 'Некорректный URL sitemap' }).optional(),
  groupIds: z.array(z.string().uuid()).optional().default([]),
})

export type ImportSitemapQuery = z.input<typeof importSitemapBodySchema>
export type ImportSitemapPayload = z.output<typeof importSitemapBodySchema>

export const importSitePageUrlsBodySchema = z.object({
  projectId: z.string().uuid({ message: 'Выберите проект' }),
  urls: z
    .array(z.string().url({ message: 'Некорректный URL' }))
    .min(1, { message: 'Вставьте хотя бы один URL' })
    .max(5000, { message: 'Не больше 5000 URL за раз' }),
  groupIds: z.array(z.string().uuid()).optional().default([]),
})

export type ImportSitePageUrlsQuery = z.input<typeof importSitePageUrlsBodySchema>
export type ImportSitePageUrlsPayload = z.output<typeof importSitePageUrlsBodySchema>

export const getSitemapImportJobQuerySchema = z.object({
  id: z.string().uuid(),
})

export type GetSitemapImportJobPayload = z.output<typeof getSitemapImportJobQuerySchema>

export const auditSitePagesBodySchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(500),
})

export type AuditSitePagesPayload = z.output<typeof auditSitePagesBodySchema>

/** Enqueue Drive Doc/Sheet → reference sync for site pages (Stage 20). */
export const syncSitePageReferencesBodySchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(500),
})

export type SyncSitePageReferencesPayload = z.output<typeof syncSitePageReferencesBodySchema>

export const getSitePageSnapshotsQuerySchema = z.object({
  sitePageId: z.string().uuid(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
})

export type GetSitePageSnapshotsQuery = z.input<typeof getSitePageSnapshotsQuerySchema>
export type GetSitePageSnapshotsPayload = z.output<typeof getSitePageSnapshotsQuerySchema>

export const getSitePageSnapshotsResponseSchema = z.object({
  items: z.array(sitePageSnapshotDTOSchema),
  meta: paginatedMetaSchema,
})

export type GetSitePageSnapshotsResponse = z.infer<typeof getSitePageSnapshotsResponseSchema>

/**
 * Attach a catalog keyword to a page.
 * Pass `keywordId` to attach an existing row, or `keyword` (phrase) to upsert into the catalog.
 */
export const createSitePageKeywordBodySchema = z
  .object({
    sitePageId: z.string().uuid(),
    keywordId: z.string().uuid().optional(),
    keyword: z.string().min(1, { message: 'Укажите ключ' }).max(500).optional(),
    locale: z.string().max(16).nullable().optional(),
    sortOrder: z.coerce.number().int().min(0).max(9999).optional().default(0),
  })
  .refine(v => Boolean(v.keywordId) || Boolean(v.keyword?.trim()), {
    message: 'Укажите ключ или keywordId',
    path: ['keyword'],
  })

export type CreateSitePageKeywordQuery = z.input<typeof createSitePageKeywordBodySchema>
export type CreateSitePageKeywordPayload = z.output<typeof createSitePageKeywordBodySchema>

export const editSitePageKeywordBodySchema = z.object({
  id: z.string().uuid(),
  sortOrder: z.coerce.number().int().min(0).max(9999).optional(),
})

export type EditSitePageKeywordPayload = z.output<typeof editSitePageKeywordBodySchema>

export const removeSitePageKeywordBodySchema = z.object({
  ids: z.array(z.string().uuid()).min(1),
})

export type RemoveSitePageKeywordPayload = z.output<typeof removeSitePageKeywordBodySchema>

/** Stage 17 — read-only cockpit slices joined by normalized URL/path. */
export const getSitePageCockpitQuerySchema = z.object({
  sitePageId: z.string().uuid(),
  period: gscPeriodSchema.default('28d'),
  comparePeriod: gscPeriodSchema.optional(),
})

export type GetSitePageCockpitQuery = z.input<typeof getSitePageCockpitQuerySchema>
export type GetSitePageCockpitPayload = z.output<typeof getSitePageCockpitQuerySchema>

export const sitePageCockpitSearchSchema = z.object({
  hasProperty: z.boolean(),
  matchedPageUrl: z.string().nullable(),
  period: gscPeriodSchema,
  periodStart: z.string(),
  periodEnd: z.string(),
  syncedAt: z.string().datetime().nullable(),
  metrics: gscOverviewSummarySchema.nullable(),
  comparePeriod: gscPeriodSchema.nullable(),
  comparePeriodStart: z.string().nullable(),
  comparePeriodEnd: z.string().nullable(),
  compareMetrics: gscOverviewSummarySchema.nullable(),
})

export type SitePageCockpitSearch = z.infer<typeof sitePageCockpitSearchSchema>

export const sitePageCockpitTrafficSchema = z.object({
  hasProperty: z.boolean(),
  matchedPagePath: z.string().nullable(),
  period: gscPeriodSchema,
  periodStart: z.string(),
  periodEnd: z.string(),
  syncedAt: z.string().datetime().nullable(),
  metrics: gaOverviewSummarySchema.nullable(),
  comparePeriod: gscPeriodSchema.nullable(),
  comparePeriodStart: z.string().nullable(),
  comparePeriodEnd: z.string().nullable(),
  compareMetrics: gaOverviewSummarySchema.nullable(),
})

export type SitePageCockpitTraffic = z.infer<typeof sitePageCockpitTrafficSchema>

export const sitePageCockpitBacklinksSchema = z.object({
  items: z.array(linkDTOSchema),
  total: z.number().int(),
})

export type SitePageCockpitBacklinks = z.infer<typeof sitePageCockpitBacklinksSchema>

export const sitePageCockpitResponseSchema = z.object({
  sitePageId: z.string().uuid(),
  projectId: z.string().uuid(),
  url: z.string().url(),
  path: z.string().min(1),
  period: gscPeriodSchema,
  search: sitePageCockpitSearchSchema,
  traffic: sitePageCockpitTrafficSchema,
  backlinks: sitePageCockpitBacklinksSchema,
})

export type SitePageCockpitResponse = z.infer<typeof sitePageCockpitResponseSchema>
export type SitePageCockpitPeriod = GscPeriod

export const parseGetSitePages = (input: unknown) => getSitePagesQuerySchema.parse(input)
export const parseGetSitePage = (input: unknown) => getSitePageQuerySchema.parse(input)
export const parseCreateSitePage = (input: unknown) => createSitePageBodySchema.parse(input)
export const parseEditSitePage = (input: unknown) => editSitePageBodySchema.parse(input)
export const parseRemoveSitePage = (input: unknown) => removeSitePageBodySchema.parse(input)
export const parseAssignSitePageGroups = (input: unknown) => assignSitePageGroupsBodySchema.parse(input)
/** @deprecated Use parseAssignSitePageGroups */
export const parseAssignSitePageSegments = parseAssignSitePageGroups
export const parseRestoreSitePages = (input: unknown) => restoreSitePagesBodySchema.parse(input)
export const parseArchiveSitePages = (input: unknown) => archiveSitePagesBodySchema.parse(input)
export const parseImportSitemap = (input: unknown) => importSitemapBodySchema.parse(input)
export const parseImportSitePageUrls = (input: unknown) => importSitePageUrlsBodySchema.parse(input)
export const parseGetSitemapImportJob = (input: unknown) => getSitemapImportJobQuerySchema.parse(input)
export const parseAuditSitePages = (input: unknown) => auditSitePagesBodySchema.parse(input)
export const parseGetSitePageSnapshots = (input: unknown) => getSitePageSnapshotsQuerySchema.parse(input)
export const parseCreateSitePageKeyword = (input: unknown) => createSitePageKeywordBodySchema.parse(input)
export const parseEditSitePageKeyword = (input: unknown) => editSitePageKeywordBodySchema.parse(input)
export const parseRemoveSitePageKeyword = (input: unknown) => removeSitePageKeywordBodySchema.parse(input)
export const parseGetSitePageCockpit = (input: unknown) => getSitePageCockpitQuerySchema.parse(input)
