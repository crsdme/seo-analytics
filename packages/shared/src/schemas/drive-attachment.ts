import { z } from 'zod'

export const DRIVE_ATTACHMENT_ROLES = [
  'text_source',
  'meta_source',
  'tz',
  'audit',
  'links_sheet',
  'keywords_sheet',
  'texts_sheet',
  'other',
] as const

export const driveAttachmentRoleSchema = z.enum(DRIVE_ATTACHMENT_ROLES)
export type DriveAttachmentRole = z.infer<typeof driveAttachmentRoleSchema>

export const DRIVE_ATTACHMENT_ENTITY_TYPES = [
  'site-page',
  'keyword',
  'link',
  'project',
] as const

export const driveAttachmentEntityTypeSchema = z.enum(DRIVE_ATTACHMENT_ENTITY_TYPES)
export type DriveAttachmentEntityType = z.infer<typeof driveAttachmentEntityTypeSchema>

export const driveAttachmentDTOSchema = z.object({
  id: z.string().uuid(),
  projectId: z.string().uuid(),
  driveFileId: z.string().min(1),
  mimeType: z.string().min(1),
  name: z.string().min(1),
  url: z.string().nullable(),
  role: driveAttachmentRoleSchema,
  entityType: driveAttachmentEntityTypeSchema.nullable(),
  entityId: z.string().uuid().nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
})

export type DriveAttachmentDTO = z.infer<typeof driveAttachmentDTOSchema>

export const getDriveAttachmentsQuerySchema = z.object({
  projectId: z.string().uuid(),
  entityType: driveAttachmentEntityTypeSchema.optional(),
  entityId: z.string().uuid().optional(),
  role: driveAttachmentRoleSchema.optional(),
})

export type GetDriveAttachmentsQuery = z.input<typeof getDriveAttachmentsQuerySchema>
export type GetDriveAttachmentsPayload = z.output<typeof getDriveAttachmentsQuerySchema>

export const getDriveAttachmentsResponseSchema = z.object({
  items: z.array(driveAttachmentDTOSchema),
})

export type GetDriveAttachmentsResponse = z.infer<typeof getDriveAttachmentsResponseSchema>

export const attachDriveAttachmentBodySchema = z
  .object({
    projectId: z.string().uuid(),
    /** Drive file id or Google Docs/Sheets/Drive file URL. */
    driveFileId: z.string().min(1).max(512),
    role: driveAttachmentRoleSchema,
    entityType: driveAttachmentEntityTypeSchema.optional(),
    entityId: z.string().uuid().optional(),
    connectionId: z.string().uuid().optional(),
    /**
     * Short-lived access token from picker-session.
     * Used to read the just-picked file under drive.file.
     */
    pickerAccessToken: z.string().min(1).optional(),
  })
  .superRefine((value, ctx) => {
    const hasType = value.entityType != null
    const hasId = value.entityId != null
    if (hasType !== hasId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'entityType and entityId must be set together',
        path: hasType ? ['entityId'] : ['entityType'],
      })
    }
  })

export type AttachDriveAttachmentQuery = z.input<typeof attachDriveAttachmentBodySchema>
export type AttachDriveAttachmentPayload = z.output<typeof attachDriveAttachmentBodySchema>

export const detachDriveAttachmentsBodySchema = z.object({
  ids: z.array(z.string().uuid()).min(1),
})

export type DetachDriveAttachmentsQuery = z.input<typeof detachDriveAttachmentsBodySchema>
export type DetachDriveAttachmentsPayload = z.output<typeof detachDriveAttachmentsBodySchema>

export const parseGetDriveAttachments = (input: unknown) =>
  getDriveAttachmentsQuerySchema.parse(input)
export const parseAttachDriveAttachment = (input: unknown) =>
  attachDriveAttachmentBodySchema.parse(input)
export const parseDetachDriveAttachments = (input: unknown) =>
  detachDriveAttachmentsBodySchema.parse(input)
