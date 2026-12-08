import { z } from 'zod'
import { projectDTOSchema } from './project.js'

/** Versioned starter subfolders under a project Drive root. */
export const DRIVE_FOLDER_TEMPLATE = [
  'audit',
  'techtasks',
  'text',
  'meta',
  'links',
  'semantics',
  'reports',
] as const

export type DriveFolderTemplateName = (typeof DRIVE_FOLDER_TEMPLATE)[number]

export const driveItemSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  mimeType: z.string(),
  isFolder: z.boolean(),
  webViewLink: z.string().nullable(),
  modifiedTime: z.string().nullable(),
})

export type DriveItem = z.infer<typeof driveItemSchema>

export const driveFolderRefSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  webViewLink: z.string().nullable(),
})

export type DriveFolderRef = z.infer<typeof driveFolderRefSchema>

export const bindDriveBodySchema = z.object({
  projectId: z.string().uuid(),
  /** Drive folder id or folder URL. Omit (or pass create: true) to create a new root. */
  folderId: z.string().min(1).max(512).optional(),
  /** Display name when creating a new root folder. Defaults to project name. */
  folderName: z.string().min(1).max(200).optional(),
  create: z.boolean().optional().default(false),
  /** Google connection used for Picker / Drive calls (required when multiple accounts). */
  connectionId: z.string().uuid().optional(),
  /**
   * Short-lived access token from picker-session.
   * Used to read the just-picked folder under drive.file (grant is tied to that OAuth moment).
   */
  pickerAccessToken: z.string().min(1).optional(),
})

export type BindDriveQuery = z.input<typeof bindDriveBodySchema>
export type BindDrivePayload = z.output<typeof bindDriveBodySchema>

export const bindDriveResponseSchema = z.object({
  project: projectDTOSchema,
  folder: driveFolderRefSchema,
  created: z.boolean(),
})

export type BindDriveResponse = z.infer<typeof bindDriveResponseSchema>

export const getDriveListQuerySchema = z.object({
  projectId: z.string().uuid(),
  /** Defaults to the project root folder. */
  parentId: z.string().min(1).optional(),
})

export type GetDriveListQuery = z.input<typeof getDriveListQuerySchema>
export type GetDriveListPayload = z.output<typeof getDriveListQuerySchema>

export const getDriveListResponseSchema = z.object({
  projectId: z.string().uuid(),
  rootFolderId: z.string().nullable(),
  parentId: z.string().nullable(),
  parent: driveFolderRefSchema.nullable(),
  items: z.array(driveItemSchema),
  template: z.array(z.string()),
  /** True when API created a new project Drive root because none existed or it was deleted. */
  autoProvisioned: z.boolean().optional().default(false),
})

export type GetDriveListResponse = z.infer<typeof getDriveListResponseSchema>

export const ensureDriveTreeBodySchema = z.object({
  projectId: z.string().uuid(),
})

export type EnsureDriveTreeQuery = z.input<typeof ensureDriveTreeBodySchema>
export type EnsureDriveTreePayload = z.output<typeof ensureDriveTreeBodySchema>

export const ensureDriveTreeResponseSchema = z.object({
  projectId: z.string().uuid(),
  rootFolderId: z.string(),
  created: z.array(driveFolderRefSchema),
  existing: z.array(driveFolderRefSchema),
  template: z.array(z.string()),
  autoProvisioned: z.boolean().optional().default(false),
})

export type EnsureDriveTreeResponse = z.infer<typeof ensureDriveTreeResponseSchema>

/** Create meta Sheet + text Docs for selected site pages (Stage 20.1). */
export const generateDriveTemplatesBodySchema = z.object({
  projectId: z.string().uuid(),
  sitePageIds: z.array(z.string().uuid()).min(1).max(100),
  createMetaSheet: z.boolean().optional().default(true),
  createTextDocs: z.boolean().optional().default(true),
})

export type GenerateDriveTemplatesQuery = z.input<typeof generateDriveTemplatesBodySchema>
export type GenerateDriveTemplatesPayload = z.output<typeof generateDriveTemplatesBodySchema>

export const generateDriveTemplatesResponseSchema = z.object({
  projectId: z.string().uuid(),
  metaSheetId: z.string().nullable(),
  metaSheetCreated: z.boolean(),
  metaRowsUpserted: z.number().int(),
  textDocsCreated: z.number().int(),
  textDocsSkipped: z.number().int(),
  attachmentsCreated: z.number().int(),
})

export type GenerateDriveTemplatesResponse = z.infer<typeof generateDriveTemplatesResponseSchema>

export const parseBindDrive = (input: unknown) => bindDriveBodySchema.parse(input)
export const parseGetDriveList = (input: unknown) => getDriveListQuerySchema.parse(input)
export const parseEnsureDriveTree = (input: unknown) => ensureDriveTreeBodySchema.parse(input)
export const parseGenerateDriveTemplates = (input: unknown) => generateDriveTemplatesBodySchema.parse(input)
