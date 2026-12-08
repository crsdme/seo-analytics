import { z } from 'zod'
import { paginationQuerySchema, paginatedMetaSchema } from '../common/pagination.js'

export const notificationTypeSchema = z.enum([
  'link.missing',
  'link.anchor_mismatch',
  'link.error',
  'page.reference_mismatch',
  'goal.at_risk',
  'goal.achieved',
])

export type NotificationType = z.infer<typeof notificationTypeSchema>

export const NOTIFICATION_TYPES: NotificationType[] = [
  'link.missing',
  'link.anchor_mismatch',
  'link.error',
  'page.reference_mismatch',
  'goal.at_risk',
  'goal.achieved',
]

export const notificationEntityTypeSchema = z.enum(['link', 'site-page', 'goal'])
export type NotificationEntityType = z.infer<typeof notificationEntityTypeSchema>

export const notificationDTOSchema = z.object({
  id: z.string().uuid(),
  type: notificationTypeSchema,
  projectId: z.string().uuid(),
  entityType: notificationEntityTypeSchema,
  entityId: z.string().uuid(),
  title: z.string(),
  body: z.string().nullable(),
  href: z.string(),
  readAt: z.string().datetime().nullable(),
  createdAt: z.string().datetime(),
})

export type NotificationDTO = z.infer<typeof notificationDTOSchema>

export const getNotificationsQuerySchema = paginationQuerySchema.extend({
  unreadOnly: z
    .union([z.boolean(), z.literal('true'), z.literal('false')])
    .optional()
    .transform(v => (v === undefined ? undefined : v === true || v === 'true')),
})

export type GetNotificationsQuery = z.input<typeof getNotificationsQuerySchema>
export type GetNotificationsPayload = z.output<typeof getNotificationsQuerySchema>

export const getNotificationsResponseSchema = z.object({
  items: z.array(notificationDTOSchema),
  meta: paginatedMetaSchema,
})

export type GetNotificationsResponse = z.infer<typeof getNotificationsResponseSchema>

export const getUnreadCountResponseSchema = z.object({
  count: z.number().int().nonnegative(),
})

export type GetUnreadCountResponse = z.infer<typeof getUnreadCountResponseSchema>

export const markNotificationsReadBodySchema = z
  .object({
    ids: z.array(z.string().uuid()).optional(),
    all: z.boolean().optional(),
  })
  .refine(
    v => v.all === true || (Array.isArray(v.ids) && v.ids.length > 0),
    { message: 'Укажите ids или all' },
  )

export type MarkNotificationsReadPayload = z.output<typeof markNotificationsReadBodySchema>

export const notificationPrefItemSchema = z.object({
  type: notificationTypeSchema,
  enabled: z.boolean(),
})

export type NotificationPrefItem = z.infer<typeof notificationPrefItemSchema>

export const getNotificationPrefsResponseSchema = z.object({
  items: z.array(notificationPrefItemSchema),
})

export type GetNotificationPrefsResponse = z.infer<typeof getNotificationPrefsResponseSchema>

export const editNotificationPrefsBodySchema = z.object({
  items: z.array(notificationPrefItemSchema).min(1),
})

export type EditNotificationPrefsPayload = z.output<typeof editNotificationPrefsBodySchema>

export const parseGetNotifications = (input: unknown) => getNotificationsQuerySchema.parse(input)
export const parseMarkNotificationsRead = (input: unknown) => markNotificationsReadBodySchema.parse(input)
export const parseEditNotificationPrefs = (input: unknown) => editNotificationPrefsBodySchema.parse(input)
