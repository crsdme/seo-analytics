import { z } from 'zod'
import { paginationQuerySchema, paginatedMetaSchema } from '../common/pagination.js'

export const checkIntervalSchema = z.enum(['hourly', 'daily', 'weekly', 'manual'])
export type CheckInterval = z.infer<typeof checkIntervalSchema>

export const linkCheckResultSchema = z.enum([
  'unknown',
  'ok',
  'missing',
  'anchor_mismatch',
  'error',
])
export type LinkCheckResult = z.infer<typeof linkCheckResultSchema>

export const linkStatusSchema = z.enum([
  'unknown',
  'ok',
  'missing',
  'anchor_mismatch',
  'error',
  'checking',
])
export type LinkStatus = z.infer<typeof linkStatusSchema>

export const gscIndexStatusSchema = z.enum([
  'unknown',
  'indexed',
  'not_indexed',
  'excluded',
  'error',
])
export type GscIndexStatus = z.infer<typeof gscIndexStatusSchema>

/** Donor (sourceUrl) SERP visibility on Links — best-effort, not GSC. */
export const serpIndexStatusSchema = z.enum([
  'checking',
  'found',
  'not_found',
  'error',
  'blocked',
])
export type SerpIndexStatus = z.infer<typeof serpIndexStatusSchema>

export const redirectHopSchema = z.object({
  url: z.string(),
  status: z.number().int(),
})
export type RedirectHop = z.infer<typeof redirectHopSchema>

const linkEnrichmentFields = {
  foundRel: z.array(z.string()).nullable(),
  isDofollow: z.boolean().nullable(),
  metaRobots: z.string().nullable(),
  xRobotsTag: z.string().nullable(),
  isIndexable: z.boolean().nullable(),
  redirectChain: z.array(redirectHopSchema).nullable(),
}

export const linkDTOSchema = z.object({
  id: z.string().uuid(),
  projectId: z.string().uuid(),
  projectName: z.string().nullable().optional(),
  projectDomain: z.string().nullable().optional(),
  categoryId: z.string().uuid().nullable(),
  categoryName: z.string().nullable().optional(),
  categoryColor: z.string().nullable().optional(),
  sourceUrl: z.string().url(),
  targetUrl: z.string().url(),
  expectedAnchor: z.string().nullable(),
  checkInterval: checkIntervalSchema,
  status: linkStatusSchema,
  lastCheckedAt: z.string().datetime().nullable(),
  nextCheckAt: z.string().datetime().nullable(),
  isActive: z.boolean(),
  ...linkEnrichmentFields,
  serpIndexStatus: serpIndexStatusSchema.nullable(),
  serpIndexCheckedAt: z.string().datetime().nullable(),
  gscClicks: z.number().nullable(),
  gscImpressions: z.number().nullable(),
  gscCtr: z.number().nullable(),
  gscPosition: z.number().nullable(),
  gscPerfSyncedAt: z.string().datetime().nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
})

export type LinkDTO = z.infer<typeof linkDTOSchema>

export const linkCheckDTOSchema = z.object({
  id: z.string().uuid(),
  linkId: z.string().uuid(),
  checkedAt: z.string().datetime(),
  result: linkCheckResultSchema,
  httpStatus: z.number().int().nullable(),
  foundHref: z.string().nullable(),
  foundAnchor: z.string().nullable(),
  errorMessage: z.string().nullable(),
  durationMs: z.number().int().nullable(),
  ...linkEnrichmentFields,
})

export type LinkCheckDTO = z.infer<typeof linkCheckDTOSchema>

export const getLinksQuerySchema = paginationQuerySchema.extend({
  projectId: z.string().uuid().optional(),
  categoryId: z.string().uuid().optional(),
  status: linkStatusSchema.optional(),
  search: z.string().optional(),
})

export type GetLinksPayload = z.output<typeof getLinksQuerySchema>

export const getLinksResponseSchema = z.object({
  items: z.array(linkDTOSchema),
  meta: paginatedMetaSchema,
})

export type GetLinksResponse = z.infer<typeof getLinksResponseSchema>

export const createLinkBodySchema = z.object({
  projectId: z.string().uuid({ message: 'Выберите проект' }),
  categoryId: z.string().uuid().nullable().optional(),
  sourceUrl: z.string().url({ message: 'Некорректный URL страницы' }),
  targetUrl: z.string().url({ message: 'Некорректная целевая ссылка' }),
  expectedAnchor: z.string().max(500, { message: 'Анкор слишком длинный' }).nullable().optional(),
  checkInterval: checkIntervalSchema.default('daily'),
  isActive: z.boolean().default(true),
})

export type CreateLinkPayload = z.output<typeof createLinkBodySchema>

export const editLinkBodySchema = z.object({
  id: z.string().uuid(),
  categoryId: z.string().uuid().nullable().optional(),
  sourceUrl: z.string().url({ message: 'Некорректный URL страницы' }).optional(),
  targetUrl: z.string().url({ message: 'Некорректная целевая ссылка' }).optional(),
  expectedAnchor: z.string().max(500, { message: 'Анкор слишком длинный' }).nullable().optional(),
  checkInterval: checkIntervalSchema.optional(),
  isActive: z.boolean().optional(),
})

export type EditLinkPayload = z.output<typeof editLinkBodySchema>

export const removeLinkBodySchema = z.object({
  ids: z.array(z.string().uuid()).min(1),
})

export type RemoveLinkPayload = z.output<typeof removeLinkBodySchema>

export const checkLinksBodySchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(100),
})

export type CheckLinksPayload = z.output<typeof checkLinksBodySchema>

export const getLinkChecksQuerySchema = paginationQuerySchema.extend({
  linkId: z.string().uuid(),
})

export type GetLinkChecksPayload = z.output<typeof getLinkChecksQuerySchema>

export const getLinkChecksResponseSchema = z.object({
  items: z.array(linkCheckDTOSchema),
  meta: paginatedMetaSchema,
})

export type GetLinkChecksResponse = z.infer<typeof getLinkChecksResponseSchema>

export const linkSerpInspectionDTOSchema = z.object({
  id: z.string().uuid(),
  linkId: z.string().uuid(),
  inspectedAt: z.string().datetime(),
  verdict: z.enum(['found', 'not_found', 'error', 'blocked']),
  httpStatus: z.number().int().nullable(),
  errorMessage: z.string().nullable(),
  durationMs: z.number().int().nullable(),
  provider: z.string().nullable(),
})

export type LinkSerpInspectionDTO = z.infer<typeof linkSerpInspectionDTOSchema>

export const getSerpInspectionsQuerySchema = paginationQuerySchema.extend({
  linkId: z.string().uuid(),
})

export type GetSerpInspectionsPayload = z.output<typeof getSerpInspectionsQuerySchema>

export const getSerpInspectionsResponseSchema = z.object({
  items: z.array(linkSerpInspectionDTOSchema),
  meta: paginatedMetaSchema,
})

export type GetSerpInspectionsResponse = z.infer<typeof getSerpInspectionsResponseSchema>

export const summaryPeriodSchema = z.enum(['7d', '30d']).default('7d')
export type SummaryPeriod = z.infer<typeof summaryPeriodSchema>

export const getLinksSummaryQuerySchema = z.object({
  period: summaryPeriodSchema,
  projectId: z.string().uuid().optional(),
})

export type GetLinksSummaryPayload = z.output<typeof getLinksSummaryQuerySchema>

export const linksSummaryCategoryBucketSchema = z.object({
  categoryId: z.string().uuid().nullable(),
  name: z.string().nullable(),
  color: z.string().nullable(),
  count: z.number().int(),
})

export type LinksSummaryCategoryBucket = z.infer<typeof linksSummaryCategoryBucketSchema>

export const linksSummaryResponseSchema = z.object({
  period: summaryPeriodSchema,
  unknown: z.number().int(),
  missing: z.number().int(),
  error: z.number().int(),
  anchorMismatch: z.number().int(),
  ok: z.number().int(),
  checking: z.number().int(),
  total: z.number().int(),
  dofollow: z.number().int(),
  nofollow: z.number().int(),
  dofollowUnknown: z.number().int(),
  serpFound: z.number().int(),
  serpNotFound: z.number().int(),
  serpOther: z.number().int(),
  byCategory: z.array(linksSummaryCategoryBucketSchema),
})

export type LinksSummaryResponse = z.infer<typeof linksSummaryResponseSchema>

export const exportLinksQuerySchema = getLinksQuerySchema.omit({ page: true, limit: true }).extend({
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(5000).optional(),
  /** Comma-separated link ids for selection export. */
  ids: z.string().optional(),
})

export type ExportLinksPayload = z.output<typeof exportLinksQuerySchema>

export const importLinksBodySchema = z.object({
  /** Fallback when a row has no project column / ref. */
  projectId: z.string().uuid({ message: 'Выберите проект' }).optional(),
  csv: z.string().min(1).optional(),
})

export type ImportLinksPayload = z.output<typeof importLinksBodySchema>

export const importLinksRowSchema = z.object({
  id: z.string().uuid().optional(),
  projectId: z.string().uuid().optional(),
  sourceUrl: z.string().url(),
  targetUrl: z.string().url(),
  expectedAnchor: z.string().max(500).nullable().optional(),
  categoryId: z.string().uuid().nullable().optional(),
  categoryName: z.string().max(200).nullable().optional(),
  checkInterval: checkIntervalSchema.optional(),
})

export type ImportLinksRow = z.output<typeof importLinksRowSchema>

export const importLinksResponseSchema = z.object({
  created: z.number().int(),
  updated: z.number().int(),
  skipped: z.number().int(),
  errors: z.array(z.object({
    row: z.number().int(),
    message: z.string(),
  })),
})

export type ImportLinksResponse = z.infer<typeof importLinksResponseSchema>

export const importLinksSheetBodySchema = z.object({
  /** Fallback when a row has no project column / ref. */
  projectId: z.string().uuid({ message: 'Выберите проект' }).optional(),
  /** Full Google Sheets URL or raw spreadsheet id. */
  spreadsheetUrl: z.string().min(1),
  /** Optional A1 range. Without sheet name uses the first sheet. Empty = first sheet A:Z. */
  range: z.string().optional().default(''),
})

export type ImportLinksSheetPayload = z.output<typeof importLinksSheetBodySchema>

export const serpIndexLinksBodySchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(100),
})

export type SerpIndexLinksPayload = z.output<typeof serpIndexLinksBodySchema>

export const parseGetLinks = (input: unknown) => getLinksQuerySchema.parse(input)
export const parseCreateLink = (input: unknown) => createLinkBodySchema.parse(input)
export const parseEditLink = (input: unknown) => editLinkBodySchema.parse(input)
export const parseRemoveLink = (input: unknown) => removeLinkBodySchema.parse(input)
export const parseCheckLinks = (input: unknown) => checkLinksBodySchema.parse(input)
export const parseGetLinkChecks = (input: unknown) => getLinkChecksQuerySchema.parse(input)
export const parseGetSerpInspections = (input: unknown) => getSerpInspectionsQuerySchema.parse(input)
export const parseGetLinksSummary = (input: unknown) => getLinksSummaryQuerySchema.parse(input)
export const parseExportLinks = (input: unknown) => exportLinksQuerySchema.parse(input)
export const parseImportLinks = (input: unknown) => importLinksBodySchema.parse(input)
export const parseImportLinksSheet = (input: unknown) => importLinksSheetBodySchema.parse(input)
export const parseSerpIndexLinks = (input: unknown) => serpIndexLinksBodySchema.parse(input)
