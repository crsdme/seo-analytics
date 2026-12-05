import { z } from 'zod'

export const apiStatusSchema = z.enum(['success', 'error'])

export const apiEnvelopeSchema = z.object({
  status: apiStatusSchema,
  code: z.number().int(),
  message: z.string(),
  data: z.unknown().optional(),
})

export type ApiEnvelope<T = unknown> = {
  status: z.infer<typeof apiStatusSchema>
  code: number
  message: string
  data?: T
}

export function successResponse<T>(data: T, message = 'OK', code = 200): ApiEnvelope<T> {
  return { status: 'success', code, message, data }
}

export function errorResponse(message: string, code = 400, data?: unknown): ApiEnvelope {
  return { status: 'error', code, message, data }
}
