import { z } from 'zod'

/** Language code from admin Languages dictionary (e.g. ru, uk, en). */
export const textLocaleSchema = z.string().trim().min(1).max(16)
export type TextLocale = z.infer<typeof textLocaleSchema>

/** Locales with dedicated check heuristics. */
export const textCheckLocaleSchema = z.enum(['ru', 'uk', 'en'])
export type TextCheckLocale = z.infer<typeof textCheckLocaleSchema>

export const textPageTypeSchema = z.enum([
  'linkbuilding',
  'commercial_category',
  'informational',
  'brand',
  'product',
])
export type TextPageType = z.infer<typeof textPageTypeSchema>

export const textVolumeTargetSchema = z.object({
  /** Single target chars-without-spaces; ±5% tolerance applies when min/max omitted. */
  target: z.number().int().positive().optional(),
  min: z.number().int().positive().optional(),
  max: z.number().int().positive().optional(),
}).superRefine((v, ctx) => {
  if (v.min != null && v.max != null && v.min > v.max) {
    ctx.addIssue({ code: 'custom', message: 'Min must be ≤ max (chars without spaces)', path: ['min'] })
  }
  if (v.target == null && v.min == null && v.max == null) {
    ctx.addIssue({ code: 'custom', message: 'Укажите целевой объём (знаков без пробелов)', path: ['target'] })
  }
})
export type TextVolumeTarget = z.infer<typeof textVolumeTargetSchema>

export const textStructureHeadingSchema = z.object({
  level: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  text: z.string().min(1),
})
export type TextStructureHeading = z.infer<typeof textStructureHeadingSchema>

export const textAnchorPairSchema = z.object({
  anchor: z.string().min(1),
  url: z.string().url(),
})
export type TextAnchorPair = z.infer<typeof textAnchorPairSchema>

/** Assignment variables (§7) used for checks and “copy TZ”. */
export const textBriefSchema = z.object({
  locale: textLocaleSchema.default('ru'),
  pageType: textPageTypeSchema.default('informational'),
  topic: z.string().default(''),
  keywords: z.array(z.string().min(1)).default([]),
  lsi: z.array(z.string().min(1)).default([]),
  volume: textVolumeTargetSchema.optional(),
  structure: z.array(textStructureHeadingSchema).default([]),
  anchors: z.array(textAnchorPairSchema).default([]),
  extraRequirements: z.string().default(''),
})
export type TextBriefQuery = z.input<typeof textBriefSchema>
export type TextBriefPayload = z.output<typeof textBriefSchema>

export const textCheckMetaSchema = z.object({
  title: z.string().default(''),
  description: z.string().default(''),
  slug: z.string().default(''),
})

export const textCheckSourceSchema = z.object({
  id: z.string().optional(),
  kind: z.enum(['url', 'paste']),
  label: z.string().default(''),
  url: z.string().url().optional(),
  text: z.string().max(200_000).default(''),
})

export const textCheckBodySchema = z.object({
  brief: textBriefSchema,
  markdown: z.string().max(200_000).default(''),
  meta: textCheckMetaSchema.optional(),
  sources: z.array(textCheckSourceSchema).max(20).optional().default([]),
})
export type TextCheckQuery = z.input<typeof textCheckBodySchema>
export type TextCheckPayload = z.output<typeof textCheckBodySchema>

export const textVolumeStatusSchema = z.enum(['ok', 'low', 'high', 'unset'])
export type TextVolumeStatus = z.infer<typeof textVolumeStatusSchema>

export const textVolumeReportSchema = z.object({
  zbp: z.number().int().nonnegative(),
  status: textVolumeStatusSchema,
  min: z.number().int().nullable(),
  max: z.number().int().nullable(),
  delta: z.number().int().nullable(),
})

export const textKeywordHitSchema = z.object({
  phrase: z.string(),
  exactCount: z.number().int().nonnegative(),
  softCount: z.number().int().nonnegative(),
  found: z.boolean(),
})

export const textKeywordsReportSchema = z.object({
  items: z.array(textKeywordHitSchema),
  missing: z.array(z.string()),
  foundCount: z.number().int().nonnegative(),
  total: z.number().int().nonnegative(),
})

export const textLsiHitSchema = z.object({
  phrase: z.string(),
  found: z.boolean(),
})

export const textLsiReportSchema = z.object({
  items: z.array(textLsiHitSchema),
  foundCount: z.number().int().nonnegative(),
  total: z.number().int().nonnegative(),
})

export const textWordFreqSchema = z.object({
  word: z.string(),
  count: z.number().int().positive(),
  densityPct: z.number(),
})

export const textNauseaReportSchema = z.object({
  classic: z.number(),
  academic: z.number(),
  waterPct: z.number().int().nonnegative(),
  wordCount: z.number().int().nonnegative(),
  coreWordCount: z.number().int().nonnegative(),
  topWords: z.array(textWordFreqSchema),
})

export const textHeadingFoundSchema = z.object({
  level: z.number().int(),
  text: z.string(),
})

export const textStructureReportSchema = z.object({
  expected: z.array(textStructureHeadingSchema),
  found: z.array(textHeadingFoundSchema),
  missing: z.array(textStructureHeadingSchema),
  extra: z.array(textHeadingFoundSchema),
  h1Count: z.number().int().nonnegative(),
  ok: z.boolean(),
})

export const textAnchorMatchStatusSchema = z.enum([
  'matched',
  'wrong_url',
  'missing',
  'extra',
  'in_heading',
  'duplicate',
])

export const textAnchorMatchSchema = z.object({
  anchor: z.string(),
  expectedUrl: z.string().nullable(),
  foundUrl: z.string().nullable(),
  status: textAnchorMatchStatusSchema,
})

export const textAnchorsReportSchema = z.object({
  items: z.array(textAnchorMatchSchema),
  ok: z.boolean(),
})

export const textLocaleReportSchema = z.object({
  target: textLocaleSchema,
  guessed: textLocaleSchema.nullable(),
  match: z.boolean().nullable(),
})

export const textAiRiskReportSchema = z.object({
  score: z.number().int().min(0).max(100),
  reasons: z.array(z.string()),
})

export const textGaugeSchema = z.object({
  score: z.number().int().min(0).max(100),
  label: z.string().optional(),
})

export const textStructureTargetsReportSchema = z.object({
  words: z.object({
    value: z.number().int().nonnegative(),
    min: z.number().int(),
    max: z.number().int(),
    ok: z.boolean(),
  }),
  headings: z.object({
    value: z.number().int().nonnegative(),
    min: z.number().int(),
    max: z.number().int(),
    ok: z.boolean(),
  }),
  paragraphs: z.object({
    value: z.number().int().nonnegative(),
    min: z.number().int(),
    max: z.number().int(),
    ok: z.boolean(),
  }),
  images: z.object({
    value: z.number().int().nonnegative(),
    min: z.number().int(),
    max: z.number().int(),
    ok: z.boolean(),
  }),
  readMinutes: z.number().nonnegative(),
})

export const textLanguageIssueSchema = z.object({
  type: z.enum(['empty', 'double_space', 'repeat_word', 'long_sentence', 'mixed_script', 'punct']),
  message: z.string(),
  excerpt: z.string().optional(),
})

export const textLanguageReportSchema = z.object({
  score: z.number().int().min(0).max(100),
  issues: z.array(textLanguageIssueSchema),
})

export const textOriginalityReportSchema = z.object({
  score: z.number().int().min(0).max(100),
  overlapPct: z.number().min(0).max(100),
  comparedSources: z.number().int().nonnegative(),
  flagship: z.array(z.string()).default([]),
})

export const textPublishItemSchema = z.object({
  id: z.string(),
  ok: z.boolean(),
  detail: z.string().optional(),
})

export const textPublishReadinessSchema = z.object({
  passed: z.number().int().nonnegative(),
  total: z.number().int().nonnegative(),
  items: z.array(textPublishItemSchema),
})

export const textMetaReportSchema = z.object({
  titleLen: z.number().int().nonnegative(),
  descriptionLen: z.number().int().nonnegative(),
  slugSet: z.boolean(),
  titleOk: z.boolean(),
  descriptionOk: z.boolean(),
})

export const textCheckReportSchema = z.object({
  volume: textVolumeReportSchema,
  keywords: textKeywordsReportSchema,
  lsi: textLsiReportSchema,
  nausea: textNauseaReportSchema,
  structure: textStructureReportSchema,
  anchors: textAnchorsReportSchema,
  locale: textLocaleReportSchema,
  aiRisk: textAiRiskReportSchema,
  score: z.number().int().min(0).max(100),
  gauges: z.object({
    spelling: textGaugeSchema,
    readability: textGaugeSchema,
    seo: textGaugeSchema,
  }),
  targets: textStructureTargetsReportSchema,
  language: textLanguageReportSchema,
  originality: textOriginalityReportSchema,
  meta: textMetaReportSchema,
  publish: textPublishReadinessSchema,
})
export type TextCheckReport = z.infer<typeof textCheckReportSchema>

/** Workflow document (Phase 2). */
export const textDocumentStatusSchema = z.enum([
  'draft',
  'tz_ready',
  'in_progress',
  'review',
  'done',
])
export type TextDocumentStatus = z.infer<typeof textDocumentStatusSchema>

export const textEditorPrefsSchema = z.object({
  width: z.enum(['narrow', 'comfortable', 'wide']).default('comfortable'),
  fontSize: z.number().int().min(12).max(24).default(17),
  lineHeight: z.number().min(1.2).max(2.4).default(1.8),
})
export type TextEditorPrefs = z.infer<typeof textEditorPrefsSchema>

export const textDocumentSourceSchema = z.object({
  id: z.string(),
  kind: z.enum(['url', 'paste']),
  label: z.string(),
  url: z.string().nullable().optional(),
  text: z.string(),
  createdAt: z.string().datetime().optional(),
})
export type TextDocumentSource = z.infer<typeof textDocumentSourceSchema>

export const textDocumentDTOSchema = z.object({
  id: z.string().uuid(),
  projectId: z.string().uuid(),
  sitePageId: z.string().uuid().nullable(),
  title: z.string(),
  status: textDocumentStatusSchema,
  brief: textBriefSchema,
  tzMarkdown: z.string(),
  bodyMarkdown: z.string(),
  metaTitle: z.string(),
  metaDescription: z.string(),
  slug: z.string(),
  editorPrefs: textEditorPrefsSchema,
  sources: z.array(textDocumentSourceSchema),
  driveFileId: z.string().nullable(),
  driveUrl: z.string().nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
})
export type TextDocumentDTO = z.infer<typeof textDocumentDTOSchema>

export const textDocumentListItemSchema = z.object({
  id: z.string().uuid(),
  projectId: z.string().uuid(),
  sitePageId: z.string().uuid().nullable(),
  title: z.string(),
  status: textDocumentStatusSchema,
  updatedAt: z.string().datetime(),
})
export type TextDocumentListItem = z.infer<typeof textDocumentListItemSchema>

export const textDocumentRevisionDTOSchema = z.object({
  id: z.string().uuid(),
  documentId: z.string().uuid(),
  title: z.string(),
  status: textDocumentStatusSchema,
  tzMarkdown: z.string(),
  bodyMarkdown: z.string(),
  metaTitle: z.string(),
  metaDescription: z.string(),
  slug: z.string(),
  createdBy: z.string().uuid().nullable(),
  createdAt: z.string().datetime(),
})
export type TextDocumentRevisionDTO = z.infer<typeof textDocumentRevisionDTOSchema>

export const listTextDocumentsQuerySchema = z.object({
  projectId: z.string().uuid(),
})
export type ListTextDocumentsPayload = z.output<typeof listTextDocumentsQuerySchema>

export const getTextDocumentQuerySchema = z.object({
  id: z.string().uuid(),
})
export type GetTextDocumentPayload = z.output<typeof getTextDocumentQuerySchema>

export const createTextDocumentBodySchema = z.object({
  projectId: z.string().uuid(),
  sitePageId: z.string().uuid().optional(),
  title: z.string().min(1).max(200).default('Untitled'),
})
export type CreateTextDocumentPayload = z.output<typeof createTextDocumentBodySchema>

export const saveTextDocumentBodySchema = z.object({
  id: z.string().uuid(),
  title: z.string().min(1).max(200).optional(),
  status: textDocumentStatusSchema.optional(),
  brief: textBriefSchema.optional(),
  tzMarkdown: z.string().max(200_000).optional(),
  bodyMarkdown: z.string().max(200_000).optional(),
  metaTitle: z.string().max(300).optional(),
  metaDescription: z.string().max(500).optional(),
  slug: z.string().max(200).optional(),
  editorPrefs: textEditorPrefsSchema.optional(),
  sources: z.array(textDocumentSourceSchema).max(20).optional(),
  /** Persist a revision snapshot when true (default on explicit Save). */
  createRevision: z.boolean().optional().default(true),
})
export type SaveTextDocumentPayload = z.output<typeof saveTextDocumentBodySchema>

export const listTextRevisionsQuerySchema = z.object({
  documentId: z.string().uuid(),
})
export type ListTextRevisionsPayload = z.output<typeof listTextRevisionsQuerySchema>

export const restoreTextRevisionBodySchema = z.object({
  documentId: z.string().uuid(),
  revisionId: z.string().uuid(),
})
export type RestoreTextRevisionPayload = z.output<typeof restoreTextRevisionBodySchema>

export const ensureTextDocumentBodySchema = z.object({
  projectId: z.string().uuid(),
  sitePageId: z.string().uuid(),
})
export type EnsureTextDocumentPayload = z.output<typeof ensureTextDocumentBodySchema>

export const importTextUrlBodySchema = z.object({
  documentId: z.string().uuid(),
  url: z.string().url(),
  /** Also append fetched text into body when empty. */
  seedBody: z.boolean().optional().default(false),
})
export type ImportTextUrlPayload = z.output<typeof importTextUrlBodySchema>

export const suggestInternalLinksBodySchema = z.object({
  projectId: z.string().uuid(),
  markdown: z.string().max(200_000).default(''),
  limit: z.number().int().min(1).max(50).optional().default(15),
})
export type SuggestInternalLinksPayload = z.output<typeof suggestInternalLinksBodySchema>

export const internalLinkSuggestionSchema = z.object({
  sitePageId: z.string().uuid(),
  path: z.string(),
  url: z.string(),
  reason: z.string(),
})
export type InternalLinkSuggestion = z.infer<typeof internalLinkSuggestionSchema>

export const pushTextDocumentDriveBodySchema = z.object({
  documentId: z.string().uuid(),
})
export type PushTextDocumentDrivePayload = z.output<typeof pushTextDocumentDriveBodySchema>

export const parseListTextDocuments = (input: unknown) => listTextDocumentsQuerySchema.parse(input)
export const parseGetTextDocument = (input: unknown) => getTextDocumentQuerySchema.parse(input)
export const parseCreateTextDocument = (input: unknown) => createTextDocumentBodySchema.parse(input)
export const parseSaveTextDocument = (input: unknown) => saveTextDocumentBodySchema.parse(input)
export const parseListTextRevisions = (input: unknown) => listTextRevisionsQuerySchema.parse(input)
export const parseRestoreTextRevision = (input: unknown) => restoreTextRevisionBodySchema.parse(input)
export const parseEnsureTextDocument = (input: unknown) => ensureTextDocumentBodySchema.parse(input)
export const parseImportTextUrl = (input: unknown) => importTextUrlBodySchema.parse(input)
export const parseSuggestInternalLinks = (input: unknown) => suggestInternalLinksBodySchema.parse(input)
export const parsePushTextDocumentDrive = (input: unknown) => pushTextDocumentDriveBodySchema.parse(input)

export const textDraftDTOSchema = z.object({
  sitePageId: z.string().uuid(),
  projectId: z.string().uuid(),
  brief: textBriefSchema.nullable(),
  draftMarkdown: z.string().nullable(),
  updatedAt: z.string().datetime().nullable(),
})
export type TextDraftDTO = z.infer<typeof textDraftDTOSchema>

export const getTextDraftQuerySchema = z.object({
  sitePageId: z.string().uuid(),
})
export type GetTextDraftPayload = z.output<typeof getTextDraftQuerySchema>

export const saveTextDraftBodySchema = z.object({
  sitePageId: z.string().uuid(),
  brief: textBriefSchema,
  draftMarkdown: z.string().max(200_000).default(''),
})
export type SaveTextDraftPayload = z.output<typeof saveTextDraftBodySchema>

export const pushTextDriveBodySchema = z.object({
  sitePageId: z.string().uuid(),
  markdown: z.string().min(1).max(200_000),
  /** Optional doc title; defaults to page path. */
  name: z.string().min(1).max(200).optional(),
})
export type PushTextDrivePayload = z.output<typeof pushTextDriveBodySchema>

export const pushTextDriveResponseSchema = z.object({
  sitePageId: z.string().uuid(),
  driveFileId: z.string(),
  url: z.string().nullable(),
  created: z.boolean(),
})
export type PushTextDriveResponse = z.infer<typeof pushTextDriveResponseSchema>

export const parseTextCheck = (input: unknown) => textCheckBodySchema.parse(input)
export const parseGetTextDraft = (input: unknown) => getTextDraftQuerySchema.parse(input)
export const parseSaveTextDraft = (input: unknown) => saveTextDraftBodySchema.parse(input)
export const parsePushTextDrive = (input: unknown) => pushTextDriveBodySchema.parse(input)
