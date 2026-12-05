const UUID_BODY = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'
const UUID_STRING_RE = new RegExp(`^${UUID_BODY}$`, 'i')
const UUID_IN_PARENS_RE = new RegExp(`\\(\\s*(${UUID_BODY})\\s*\\)`, 'gi')
const ENUM_IN_PARENS_RE = /\(\s*([a-z0-9_-]+)\s*\)\s*$/i

/** Format dropdown / cell value as `Label (id)` — Remnants style. */
export function formatRef(label: string, id: string): string {
  return `${label} (${id})`
}

/** Last `(uuid)` in the string — names with parentheses stay safe. */
export function extractLastUuidInParens(value: string): string | undefined {
  const matches = [...value.matchAll(UUID_IN_PARENS_RE)]
  if (matches.length === 0) return undefined
  return matches[matches.length - 1]![1]
}

/** Bare uuid or last `(uuid)` in parens. */
export function parseRefId(value: string | null | undefined): string | undefined {
  if (value == null) return undefined
  const trimmed = value.trim()
  if (!trimmed) return undefined
  const fromParens = extractLastUuidInParens(trimmed)
  if (fromParens) return fromParens
  if (UUID_STRING_RE.test(trimmed)) return trimmed
  return undefined
}

/** Bare enum token or last `(token)` — e.g. `Ежедневно (daily)` → `daily`. */
export function parseRefToken(value: string | null | undefined): string | undefined {
  if (value == null) return undefined
  const trimmed = value.trim()
  if (!trimmed) return undefined
  const m = trimmed.match(ENUM_IN_PARENS_RE)
  if (m?.[1]) return m[1].toLowerCase()
  return trimmed.toLowerCase()
}

/**
 * Accept full Google Sheets URL or raw spreadsheet id.
 * https://docs.google.com/spreadsheets/d/<ID>/edit...
 */
export function parseSpreadsheetId(input: string): string | undefined {
  const trimmed = input.trim()
  if (!trimmed) return undefined
  const fromUrl = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/)
  if (fromUrl?.[1]) return fromUrl[1]
  if (/^[a-zA-Z0-9-_]+$/.test(trimmed)) return trimmed
  return undefined
}

/**
 * Accept Drive folder URL or raw folder id.
 * https://drive.google.com/drive/folders/<ID>
 * https://drive.google.com/open?id=<ID>
 */
export function parseDriveFolderId(input: string): string | undefined {
  const trimmed = input.trim()
  if (!trimmed) return undefined
  const fromFolders = trimmed.match(/\/folders\/([a-zA-Z0-9-_]+)/)
  if (fromFolders?.[1]) return fromFolders[1]
  const fromQuery = trimmed.match(/[?&]id=([a-zA-Z0-9-_]+)/)
  if (fromQuery?.[1]) return fromQuery[1]
  if (/^[a-zA-Z0-9-_]+$/.test(trimmed)) return trimmed
  return undefined
}

/**
 * Accept Drive/Docs/Sheets file URL or raw file id.
 * https://drive.google.com/file/d/<ID>/...
 * https://docs.google.com/document/d/<ID>/...
 * https://docs.google.com/spreadsheets/d/<ID>/...
 * https://drive.google.com/open?id=<ID>
 */
export function parseDriveFileId(input: string): string | undefined {
  const trimmed = input.trim()
  if (!trimmed) return undefined
  const fromPath = trimmed.match(
    /\/(?:file|document|spreadsheets|presentation|forms)\/d\/([a-zA-Z0-9-_]+)/,
  )
  if (fromPath?.[1]) return fromPath[1]
  const fromQuery = trimmed.match(/[?&]id=([a-zA-Z0-9-_]+)/)
  if (fromQuery?.[1]) return fromQuery[1]
  if (/^[a-zA-Z0-9-_]+$/.test(trimmed)) return trimmed
  return undefined
}
