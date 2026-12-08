import { z } from 'zod'
import { driveAttachmentDTOSchema } from './drive-attachment.js'

/** Domains that can be published to a dedicated Google Sheet (one stage each). */
export const DOMAIN_SHEET_DOMAINS = ['links', 'keywords', 'texts'] as const
export const domainSheetDomainSchema = z.enum(DOMAIN_SHEET_DOMAINS)
export type DomainSheetDomain = z.infer<typeof domainSheetDomainSchema>

/**
 * Links domain Sheet column mapping (v1).
 * Same order as xlsx/CSV export so `/api/links/import-sheet` round-trips.
 */
export const LINKS_DOMAIN_SHEET_MAPPING_VERSION = 1 as const
export const LINKS_DOMAIN_SHEET_NAME = 'purchased-links' as const
export const LINKS_DOMAIN_SHEET_HEADERS = [
  'id',
  'project',
  'category',
  'sourceUrl',
  'targetUrl',
  'expectedAnchor',
  'checkInterval',
] as const

/**
 * Keywords domain Sheet column mapping (v1 / Stage 21b).
 * Same order as xlsx/CSV export so keyword import-sheet round-trips.
 * Lives under Drive `semantics/` as `semantics`.
 */
export const KEYWORDS_DOMAIN_SHEET_MAPPING_VERSION = 1 as const
export const KEYWORDS_DOMAIN_SHEET_NAME = 'semantics' as const
export const KEYWORDS_DOMAIN_SHEET_HEADERS = [
  'id',
  'project',
  'phrase',
  'frequency',
  'segment',
  'locale',
  'priority',
] as const

/**
 * Texts domain Sheet column mapping (v1 / Stage 21c).
 * One row per SitePage: URL + TZ Doc + finished text Doc (`text_source`).
 * Lives under Drive `text/` as `texts`.
 */
export const TEXTS_DOMAIN_SHEET_MAPPING_VERSION = 1 as const
export const TEXTS_DOMAIN_SHEET_NAME = 'texts' as const
export const TEXTS_DOMAIN_SHEET_HEADERS = [
  'id',
  'url',
  'path',
  'tzDocUrl',
  'textDocUrl',
] as const

export const publishDomainSheetBodySchema = z.object({
  projectId: z.string().uuid(),
  domain: domainSheetDomainSchema,
})

export type PublishDomainSheetQuery = z.input<typeof publishDomainSheetBodySchema>
export type PublishDomainSheetPayload = z.output<typeof publishDomainSheetBodySchema>

export const publishDomainSheetResponseSchema = z.object({
  projectId: z.string().uuid(),
  domain: domainSheetDomainSchema,
  spreadsheetId: z.string().min(1),
  spreadsheetUrl: z.string().nullable(),
  spreadsheetName: z.string().min(1),
  created: z.boolean(),
  rowsWritten: z.number().int().nonnegative(),
  mappingVersion: z.number().int().positive(),
  attachment: driveAttachmentDTOSchema.nullable(),
  attachmentCreated: z.boolean(),
})

export type PublishDomainSheetResponse = z.infer<typeof publishDomainSheetResponseSchema>

export const parsePublishDomainSheet = (input: unknown) => publishDomainSheetBodySchema.parse(input)

/**
 * Master index Sheet (Stage 22): map of hyperlinks to domain Sheets / key Docs.
 * Not a second database — labels + links + status only.
 * v5: Index adds Reports section (links to Drive Docs under reports/).
 * v4: Index `sheet` = in-workbook `#gid=` HYPERLINK; section tabs `link` = labeled textFormat hyperlink.
 */
export const MASTER_SHEET_MAPPING_VERSION = 5 as const
export const MASTER_SHEET_NAME = 'master' as const

/** Overview tab — external URLs to domain Sheets / Drive resources. */
export const MASTER_INDEX_HEADERS = [
  'section',
  'sheet',
  'status',
  'updatedAt',
  'items',
] as const

/** Per-section tabs (section is the tab name). */
export const MASTER_SECTION_HEADERS = [
  'label',
  'link',
  'status',
  'updatedAt',
] as const

/** @deprecated use MASTER_INDEX_HEADERS / MASTER_SECTION_HEADERS */
export const MASTER_SHEET_HEADERS = MASTER_INDEX_HEADERS

/** Tab titles inside the Master spreadsheet (order = tab order). */
export const MASTER_SHEET_TABS = [
  { key: 'index', title: 'Index' },
  { key: 'project', title: 'Project' },
  { key: 'links', title: 'Links' },
  { key: 'semantics', title: 'Semantics' },
  { key: 'texts', title: 'Texts' },
  { key: 'reports', title: 'Reports' },
  { key: 'meta', title: 'Meta' },
  { key: 'docs', title: 'Docs' },
] as const

export type MasterSheetTabKey = (typeof MASTER_SHEET_TABS)[number]['key']

export const masterSheetSectionStatusSchema = z.enum([
  'linked',
  'not_published',
  'missing',
])
export type MasterSheetSectionStatus = z.infer<typeof masterSheetSectionStatusSchema>

export const refreshMasterSheetBodySchema = z.object({
  projectId: z.string().uuid(),
})

export type RefreshMasterSheetQuery = z.input<typeof refreshMasterSheetBodySchema>
export type RefreshMasterSheetPayload = z.output<typeof refreshMasterSheetBodySchema>

export const masterSheetSectionSchema = z.object({
  section: z.string().min(1),
  label: z.string().min(1),
  status: masterSheetSectionStatusSchema,
  url: z.string().nullable(),
})

export type MasterSheetSection = z.infer<typeof masterSheetSectionSchema>

export const refreshMasterSheetResponseSchema = z.object({
  projectId: z.string().uuid(),
  spreadsheetId: z.string().min(1),
  spreadsheetUrl: z.string().nullable(),
  spreadsheetName: z.string().min(1),
  created: z.boolean(),
  rowsWritten: z.number().int().nonnegative(),
  mappingVersion: z.number().int().positive(),
  refreshedAt: z.string().datetime(),
  sections: z.array(masterSheetSectionSchema),
})

export type RefreshMasterSheetResponse = z.infer<typeof refreshMasterSheetResponseSchema>

export const parseRefreshMasterSheet = (input: unknown) => refreshMasterSheetBodySchema.parse(input)

/** One-shot UX: publish all domain Sheets + refresh Master index. */
export const syncSheetsBodySchema = z.object({
  projectId: z.string().uuid(),
})

export type SyncSheetsQuery = z.input<typeof syncSheetsBodySchema>
export type SyncSheetsPayload = z.output<typeof syncSheetsBodySchema>

export const syncSheetsDomainResultSchema = z.object({
  domain: domainSheetDomainSchema,
  spreadsheetId: z.string().min(1),
  spreadsheetUrl: z.string().nullable(),
  spreadsheetName: z.string().min(1),
  created: z.boolean(),
  rowsWritten: z.number().int().nonnegative(),
})

export const syncSheetsResponseSchema = z.object({
  projectId: z.string().uuid(),
  domains: z.array(syncSheetsDomainResultSchema),
  master: refreshMasterSheetResponseSchema,
})

export type SyncSheetsResponse = z.infer<typeof syncSheetsResponseSchema>

export const parseSyncSheets = (input: unknown) => syncSheetsBodySchema.parse(input)
