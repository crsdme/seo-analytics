import { z } from 'zod'
import { paginationQuerySchema, paginatedMetaSchema } from '../common/pagination.js'

/** Recommended CSS class sites wrap main copy in for audit/coverage. */
export const SEO_CONTENT_CLASS = 'seo-app-content'
/** Default CSS selector when project.contentSelector is empty. */
export const DEFAULT_CONTENT_SELECTOR = `.${SEO_CONTENT_CLASS}`

/** Effective selector for page audit text extract. */
export function resolveContentSelector(contentSelector?: string | null): string {
  const trimmed = contentSelector?.trim()
  return trimmed || DEFAULT_CONTENT_SELECTOR
}

export const projectDTOSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1),
  domain: z.string().min(1),
  priority: z.number().int(),
  gscPropertyUri: z.string().nullable(),
  gaPropertyId: z.string().nullable(),
  driveFolderId: z.string().nullable(),
  /**
   * CSS selector(s) for main content (audit textHash/excerpt + reference coverage).
   * Comma-separated list OK (e.g. `h1, .seo-app-content`) — all matches concatenated.
   * Empty/null → DEFAULT_CONTENT_SELECTOR (`.seo-app-content`).
   */
  contentSelector: z.string().nullable(),
  /** Google Spreadsheet id for the project Master index Sheet (Stage 22). App-owned. */
  masterSheetId: z.string().nullable(),
  googleConnectionId: z.string().uuid().nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
})

export type ProjectDTO = z.infer<typeof projectDTOSchema>

export const getProjectsQuerySchema = paginationQuerySchema.extend({
  search: z.string().optional(),
})

export type GetProjectsQuery = z.input<typeof getProjectsQuerySchema>
export type GetProjectsPayload = z.output<typeof getProjectsQuerySchema>

export const getProjectsResponseSchema = z.object({
  items: z.array(projectDTOSchema),
  meta: paginatedMetaSchema,
})

export type GetProjectsResponse = z.infer<typeof getProjectsResponseSchema>

export const createProjectBodySchema = z.object({
  name: z.string().min(1, { message: 'Укажите название' }).max(200, { message: 'Название слишком длинное' }),
  domain: z.string().min(1, { message: 'Укажите домен' }).max(255, { message: 'Домен слишком длинный' }).transform(d => d.replace(/^https?:\/\//, '').replace(/\/$/, '').toLowerCase()),
  priority: z.coerce.number().int().min(0).max(9999).optional().default(0),
})

export type CreateProjectQuery = z.input<typeof createProjectBodySchema>
export type CreateProjectPayload = z.output<typeof createProjectBodySchema>

export const editProjectBodySchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1, { message: 'Укажите название' }).max(200, { message: 'Название слишком длинное' }).optional(),
  domain: z.string().min(1, { message: 'Укажите домен' }).max(255, { message: 'Домен слишком длинный' }).transform(d => d.replace(/^https?:\/\//, '').replace(/\/$/, '').toLowerCase()).optional(),
  priority: z.coerce.number().int().min(0).max(9999).optional(),
  gscPropertyUri: z.string().max(512).nullable().optional(),
  gaPropertyId: z.string().max(128).nullable().optional(),
  driveFolderId: z.string().max(256).nullable().optional(),
  contentSelector: z
    .string()
    .max(512)
    .nullable()
    .optional()
    .transform(v => {
      if (v == null) return v
      const trimmed = v.trim()
      return trimmed.length === 0 ? null : trimmed
    }),
  googleConnectionId: z.string().uuid().nullable().optional(),
})

export type EditProjectQuery = z.input<typeof editProjectBodySchema>
export type EditProjectPayload = z.output<typeof editProjectBodySchema>

export const removeProjectBodySchema = z.object({
  ids: z.array(z.string().uuid()).min(1),
})

export type RemoveProjectPayload = z.output<typeof removeProjectBodySchema>

export const getProjectBodySchema = z.object({
  id: z.string().uuid(),
})

/** Projects the current user may assign to another user (admin: all; else: owned). */
export const getAssignableProjectsResponseSchema = z.object({
  items: z.array(z.object({
    id: z.string().uuid(),
    name: z.string().min(1),
    domain: z.string().min(1),
  })),
})

export type GetAssignableProjectsResponse = z.infer<typeof getAssignableProjectsResponseSchema>

export const parseGetProjects = (input: unknown) => getProjectsQuerySchema.parse(input)
export const parseCreateProject = (input: unknown) => createProjectBodySchema.parse(input)
export const parseEditProject = (input: unknown) => editProjectBodySchema.parse(input)
export const parseRemoveProject = (input: unknown) => removeProjectBodySchema.parse(input)
export const parseGetProject = (input: unknown) => getProjectBodySchema.parse(input)
