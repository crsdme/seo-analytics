import { z } from 'zod'
import { paginationQuerySchema, paginatedMetaSchema } from '../common/pagination.js'

export const keywordSegmentRefSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional().default('#64748b'),
})

export type KeywordSegmentRef = z.infer<typeof keywordSegmentRefSchema>

export const keywordDTOSchema = z.object({
  id: z.string().uuid(),
  projectId: z.string().uuid(),
  projectName: z.string().nullable().optional(),
  phrase: z.string().min(1),
  locale: z.string().nullable(),
  frequency: z.number().int().nullable(),
  segments: z.array(keywordSegmentRefSchema).default([]),
  priority: z.number().int(),
  pageCount: z.number().int().optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
})

export type KeywordDTO = z.infer<typeof keywordDTOSchema>

export const getKeywordsQuerySchema = paginationQuerySchema.extend({
  projectId: z.string().uuid().optional(),
  search: z.string().optional(),
  segmentId: z.string().uuid().optional(),
  withoutSegment: z
    .enum(['true', 'false'])
    .optional()
    .transform(v => (v === undefined ? undefined : v === 'true')),
  locale: z.string().optional(),
  unattached: z
    .enum(['true', 'false'])
    .optional()
    .transform(v => (v === undefined ? undefined : v === 'true')),
})

export type GetKeywordsQuery = z.input<typeof getKeywordsQuerySchema>
export type GetKeywordsPayload = z.output<typeof getKeywordsQuerySchema>

export const getKeywordsResponseSchema = z.object({
  items: z.array(keywordDTOSchema),
  meta: paginatedMetaSchema,
})

export type GetKeywordsResponse = z.infer<typeof getKeywordsResponseSchema>

export const createKeywordBodySchema = z.object({
  projectId: z.string().uuid({ message: 'Выберите проект' }),
  phrase: z.string().min(1, { message: 'Укажите ключ' }).max(500),
  locale: z.string().max(16).nullable().optional(),
  frequency: z.coerce.number().int().min(0).nullable().optional(),
  segmentIds: z.array(z.string().uuid()).optional().default([]),
  priority: z.coerce.number().int().min(0).max(9999).optional().default(0),
  sitePageIds: z.array(z.string().uuid()).optional().default([]),
})

export type CreateKeywordQuery = z.input<typeof createKeywordBodySchema>
export type CreateKeywordPayload = z.output<typeof createKeywordBodySchema>

export const editKeywordBodySchema = z.object({
  id: z.string().uuid(),
  phrase: z.string().min(1).max(500).optional(),
  locale: z.string().max(16).nullable().optional(),
  frequency: z.coerce.number().int().min(0).nullable().optional(),
  segmentIds: z.array(z.string().uuid()).optional(),
  priority: z.coerce.number().int().min(0).max(9999).optional(),
})

export type EditKeywordPayload = z.output<typeof editKeywordBodySchema>

export const removeKeywordBodySchema = z.object({
  ids: z.array(z.string().uuid()).min(1),
})

export type RemoveKeywordPayload = z.output<typeof removeKeywordBodySchema>

export const attachKeywordPagesBodySchema = z.object({
  keywordId: z.string().uuid(),
  sitePageIds: z.array(z.string().uuid()).min(1).max(500),
})

export type AttachKeywordPagesPayload = z.output<typeof attachKeywordPagesBodySchema>

export const detachKeywordPagesBodySchema = z.object({
  keywordId: z.string().uuid(),
  sitePageIds: z.array(z.string().uuid()).min(1).max(500),
})

export type DetachKeywordPagesPayload = z.output<typeof detachKeywordPagesBodySchema>

export const exportKeywordsQuerySchema = getKeywordsQuerySchema.omit({ page: true, limit: true }).extend({
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(20000).optional(),
  /** Comma-separated keyword ids for selection export. */
  ids: z.string().optional(),
})

export type ExportKeywordsPayload = z.output<typeof exportKeywordsQuerySchema>

export const importKeywordsBodySchema = z.object({
  /** Fallback when a row has no project column / ref. */
  projectId: z.string().uuid({ message: 'Выберите проект' }).optional(),
  csv: z.string().min(1).optional(),
})

export type ImportKeywordsPayload = z.output<typeof importKeywordsBodySchema>

export const importKeywordRowSchema = z.object({
  id: z.string().uuid().optional(),
  projectId: z.string().uuid().optional(),
  phrase: z.string().min(1).max(500),
  locale: z.string().max(16).nullable().optional(),
  frequency: z.number().int().min(0).nullable().optional(),
  segmentIds: z.array(z.string().uuid()).optional(),
  segmentNames: z.array(z.string().max(200)).optional(),
  /** @deprecated Prefer segmentIds / segmentNames (multi). */
  segmentId: z.string().uuid().nullable().optional(),
  /** @deprecated Prefer segmentNames (multi). */
  segmentName: z.string().max(200).nullable().optional(),
  priority: z.number().int().min(0).max(9999).optional(),
})

export type ImportKeywordRow = z.output<typeof importKeywordRowSchema>

export const importKeywordsResponseSchema = z.object({
  created: z.number().int(),
  updated: z.number().int(),
  skipped: z.number().int(),
  errors: z.array(z.object({
    row: z.number().int(),
    message: z.string(),
  })),
})

export type ImportKeywordsResponse = z.infer<typeof importKeywordsResponseSchema>

export const importKeywordsSheetBodySchema = z.object({
  projectId: z.string().uuid({ message: 'Выберите проект' }).optional(),
  spreadsheetUrl: z.string().min(1),
  range: z.string().optional().default(''),
})

export type ImportKeywordsSheetPayload = z.output<typeof importKeywordsSheetBodySchema>

export const parseGetKeywords = (input: unknown) => getKeywordsQuerySchema.parse(input)
export const parseCreateKeyword = (input: unknown) => createKeywordBodySchema.parse(input)
export const parseEditKeyword = (input: unknown) => editKeywordBodySchema.parse(input)
export const parseRemoveKeyword = (input: unknown) => removeKeywordBodySchema.parse(input)
export const parseAttachKeywordPages = (input: unknown) => attachKeywordPagesBodySchema.parse(input)
export const parseDetachKeywordPages = (input: unknown) => detachKeywordPagesBodySchema.parse(input)
export const parseExportKeywords = (input: unknown) => exportKeywordsQuerySchema.parse(input)
export const parseImportKeywords = (input: unknown) => importKeywordsBodySchema.parse(input)
export const parseImportKeywordsSheet = (input: unknown) => importKeywordsSheetBodySchema.parse(input)
