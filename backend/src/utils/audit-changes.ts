import type { AuditLogChange } from '@seo/shared'

const DEFAULT_OMIT = new Set([
  'id',
  '_id',
  '__v',
  'createdAt',
  'updatedAt',
  'passwordHash',
  'password',
])

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value) && !(value instanceof Date)
}

function isEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime()
  if (typeof a !== typeof b) return false
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false
    return a.every((item, i) => isEqual(item, b[i]))
  }
  if (isPlainObject(a) && isPlainObject(b)) {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)])
    for (const key of keys) {
      if (!isEqual(a[key], b[key])) return false
    }
    return true
  }
  return false
}

function normalize(value: unknown, omit: Set<string>): unknown {
  if (value == null) return value
  if (value instanceof Date) return value.toISOString()
  if (Array.isArray(value)) return value.map(item => normalize(item, omit))
  if (isPlainObject(value)) {
    const out: Record<string, unknown> = {}
    for (const [key, nested] of Object.entries(value)) {
      if (omit.has(key)) continue
      out[key] = normalize(nested, omit)
    }
    return out
  }
  return value
}

function toSnapshot(value: unknown, omit: Set<string>): Record<string, unknown> {
  const normalized = normalize(value, omit)
  return isPlainObject(normalized) ? normalized : {}
}

function getByPath(obj: Record<string, unknown>, path: string): unknown {
  return path.split('.').reduce<unknown>((acc, key) => {
    if (!isPlainObject(acc)) return undefined
    return acc[key]
  }, obj)
}

function diffDeep(prev: Record<string, unknown>, next: Record<string, unknown>): Record<string, unknown> {
  if (isEqual(prev, next)) return {}

  const result: Record<string, unknown> = {}
  const keys = new Set([...Object.keys(prev), ...Object.keys(next)])

  for (const key of keys) {
    if (!(key in next)) continue
    const a = prev[key]
    const b = next[key]
    if (isEqual(a, b)) continue
    if (Array.isArray(a) || Array.isArray(b)) {
      result[key] = b
    }
    else if (isPlainObject(a) && isPlainObject(b)) {
      const nested = diffDeep(a, b)
      if (Object.keys(nested).length) result[key] = nested
    }
    else {
      result[key] = b
    }
  }

  return result
}

function flattenDiff(
  diff: Record<string, unknown>,
  prev: Record<string, unknown>,
  next: Record<string, unknown>,
  basePath = '',
): AuditLogChange[] {
  const changes: AuditLogChange[] = []

  for (const [key, child] of Object.entries(diff)) {
    const path = basePath ? `${basePath}.${key}` : key
    if (isPlainObject(child)) {
      changes.push(...flattenDiff(child, prev, next, path))
    }
    else {
      changes.push({
        path,
        before: getByPath(prev, path),
        after: getByPath(next, path),
      })
    }
  }

  return changes
}

/** Universal create/edit/remove audit changes from before/after snapshots. */
export function buildAuditChanges(
  before: unknown,
  after: unknown,
  options?: { omit?: Iterable<string> },
): AuditLogChange[] {
  const omit = new Set([...DEFAULT_OMIT, ...(options?.omit ?? [])])
  const prev = toSnapshot(before, omit)
  const next = toSnapshot(after, omit)

  if (Object.keys(next).length === 0 && Object.keys(prev).length > 0) {
    return Object.entries(prev).map(([path, value]) => ({
      path,
      before: value,
      after: null,
    }))
  }

  return flattenDiff(diffDeep(prev, next), prev, next)
}
