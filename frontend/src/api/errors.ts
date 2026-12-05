type ZodFlatten = {
  formErrors?: string[]
  fieldErrors?: Record<string, string[] | undefined>
}

export class ApiError extends Error {
  readonly fieldErrors: Record<string, string>
  readonly code?: number

  constructor(message: string, fieldErrors: Record<string, string> = {}, code?: number) {
    super(message)
    this.name = 'ApiError'
    this.fieldErrors = fieldErrors
    this.code = code
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function parseFlatten(data: unknown): ZodFlatten | null {
  if (!isRecord(data)) return null
  if (!('fieldErrors' in data) && !('formErrors' in data)) return null
  return data as ZodFlatten
}

function flattenToFieldErrors(flatten: ZodFlatten): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [key, messages] of Object.entries(flatten.fieldErrors ?? {})) {
    const msg = messages?.find(Boolean)
    if (msg) out[key] = msg
  }
  return out
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error
  if (error instanceof Error) return new ApiError(error.message)
  return new ApiError('Request failed')
}

export function createApiErrorFromResponse(payload: {
  message?: string
  code?: number
  data?: unknown
}): ApiError {
  const flatten = parseFlatten(payload.data)
  const fieldErrors = flatten ? flattenToFieldErrors(flatten) : {}
  const formErrors = flatten?.formErrors?.filter(Boolean) ?? []

  const fieldMessages = Object.values(fieldErrors)
  const details = [...formErrors, ...fieldMessages]

  const message = details.length > 0
    ? details.join('. ')
    : (payload.message && payload.message !== 'Validation error'
        ? payload.message
        : 'Check the form fields')

  return new ApiError(message, fieldErrors, payload.code)
}
