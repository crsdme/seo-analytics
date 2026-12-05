import { asc, desc, type AnyColumn, type SQL } from 'drizzle-orm'
import { parseSortParam } from '@seo/shared'

/** Build order-by clauses from a sort query string using an allowlisted column map. */
export function buildOrderBy(
  sort: string | undefined,
  columns: Record<string, AnyColumn>,
  fallback: SQL,
): SQL[] {
  const parsed = parseSortParam(sort)
  const orders: SQL[] = []
  for (const [key, dir] of Object.entries(parsed)) {
    const col = columns[key]
    if (!col) continue
    orders.push(dir === 'desc' ? desc(col) : asc(col))
  }
  return orders.length > 0 ? orders : [fallback]
}
