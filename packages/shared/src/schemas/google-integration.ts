import { z } from 'zod'

export const googleConnectionDTOSchema = z.object({
  id: z.string().uuid(),
  email: z.string().nullable(),
  scopes: z.array(z.string()),
  hasSearchConsole: z.boolean(),
  hasSheets: z.boolean(),
  /** Full spreadsheets scope (write) — required for template generate / Sheet publish. */
  hasSheetsWrite: z.boolean(),
  hasAnalytics: z.boolean(),
  hasDrive: z.boolean(),
  updatedAt: z.string().datetime(),
})

export type GoogleConnectionDTO = z.infer<typeof googleConnectionDTOSchema>

/** @deprecated use googleConnectionsListResponseSchema — kept for transitional FE */
export const googleConnectionStatusSchema = z.object({
  connected: z.boolean(),
  email: z.string().nullable(),
  scopes: z.array(z.string()),
  hasSearchConsole: z.boolean(),
  hasSheets: z.boolean(),
  hasSheetsWrite: z.boolean(),
  hasAnalytics: z.boolean(),
  hasDrive: z.boolean(),
  updatedAt: z.string().datetime().nullable(),
  connections: z.array(googleConnectionDTOSchema).default([]),
})

export type GoogleConnectionStatus = z.infer<typeof googleConnectionStatusSchema>

export const googleConnectionsListResponseSchema = z.object({
  items: z.array(googleConnectionDTOSchema),
})

export type GoogleConnectionsListResponse = z.infer<typeof googleConnectionsListResponseSchema>

export const gscPropertySchema = z.object({
  siteUrl: z.string(),
  permissionLevel: z.string().nullable(),
  connectionId: z.string().uuid(),
  connectionEmail: z.string().nullable(),
})

export type GscProperty = z.infer<typeof gscPropertySchema>

export const listGscPropertiesResponseSchema = z.object({
  items: z.array(gscPropertySchema),
})

export type ListGscPropertiesResponse = z.infer<typeof listGscPropertiesResponseSchema>

export const gaPropertySchema = z.object({
  propertyId: z.string(),
  displayName: z.string(),
  accountDisplayName: z.string().nullable(),
  connectionId: z.string().uuid(),
  connectionEmail: z.string().nullable(),
})

export type GaProperty = z.infer<typeof gaPropertySchema>

export const listGaPropertiesResponseSchema = z.object({
  items: z.array(gaPropertySchema),
})

export type ListGaPropertiesResponse = z.infer<typeof listGaPropertiesResponseSchema>

export const googleConnectResponseSchema = z.object({
  url: z.string().url(),
})

export type GoogleConnectResponse = z.infer<typeof googleConnectResponseSchema>

export const disconnectGoogleBodySchema = z.object({
  connectionId: z.string().uuid().optional(),
})

export type DisconnectGooglePayload = z.output<typeof disconnectGoogleBodySchema>

export const googlePickerSessionQuerySchema = z.object({
  connectionId: z.string().uuid().optional(),
})

export type GooglePickerSessionQuery = z.input<typeof googlePickerSessionQuerySchema>
export type GooglePickerSessionPayload = z.output<typeof googlePickerSessionQuerySchema>

/** Short-lived session for Google Picker (drive.file bind-existing). */
export const googlePickerSessionResponseSchema = z.object({
  clientId: z.string().min(1),
  apiKey: z.string().min(1),
  accessToken: z.string().min(1),
  appId: z.string().nullable(),
  connectionId: z.string().uuid(),
  hasDrive: z.boolean(),
})

export type GooglePickerSessionResponse = z.infer<typeof googlePickerSessionResponseSchema>

export const parseGooglePickerSession = (input: unknown) =>
  googlePickerSessionQuerySchema.parse(input)
