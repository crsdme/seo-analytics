import { z } from 'zod'

export const sortQuerySchema = z.string().optional()

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sort: sortQuerySchema,
})

export type PaginationQuery = z.input<typeof paginationQuerySchema>
export type PaginationPayload = z.output<typeof paginationQuerySchema>

/** Parse `field:asc,field2:desc` into a map. */
export function parseSortParam(sort?: string): Record<string, 'asc' | 'desc'> {
  if (!sort?.trim()) return {}
  const out: Record<string, 'asc' | 'desc'> = {}
  for (const part of sort.split(',')) {
    const [id, dir] = part.trim().split(':')
    if (!id) continue
    out[id] = (dir ?? 'asc').toLowerCase() === 'desc' ? 'desc' : 'asc'
  }
  return out
}

export const paginatedMetaSchema = z.object({
  page: z.number().int(),
  limit: z.number().int(),
  total: z.number().int(),
  totalPages: z.number().int(),
})

export type PaginatedMeta = z.infer<typeof paginatedMetaSchema>

export function paginatedMeta(page: number, limit: number, total: number): PaginatedMeta {
  return {
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  }
}
