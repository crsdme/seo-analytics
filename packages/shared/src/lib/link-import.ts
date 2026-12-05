import { checkIntervalSchema, importLinksRowSchema, type ImportLinksRow } from '../schemas/link.js'
import { parseRefId, parseRefToken } from './parse-ref.js'

type ColumnKey =
  | 'id'
  | 'projectId'
  | 'sourceUrl'
  | 'targetUrl'
  | 'expectedAnchor'
  | 'categoryId'
  | 'categoryName'
  | 'checkInterval'
  | 'skip'

const HEADER_ALIASES: Record<string, ColumnKey> = {
  id: 'id',
  project: 'projectId',
  projectid: 'projectId',
  project_id: 'projectId',
  sourceurl: 'sourceUrl',
  source_url: 'sourceUrl',
  source: 'sourceUrl',
  targeturl: 'targetUrl',
  target_url: 'targetUrl',
  target: 'targetUrl',
  expectedanchor: 'expectedAnchor',
  expected_anchor: 'expectedAnchor',
  anchor: 'expectedAnchor',
  category: 'categoryId',
  categoryid: 'categoryId',
  category_id: 'categoryId',
  categoryname: 'categoryName',
  category_name: 'categoryName',
  checkinterval: 'checkInterval',
  check_interval: 'checkInterval',
  interval: 'checkInterval',
  status: 'skip',
}

function normalizeHeader(h: string): string {
  return h.toLowerCase().replace(/\s+/g, '').replace(/\(.*?\)/g, '')
}

function splitCsvLine(line: string): string[] {
  const cells: string[] = []
  let current = ''
  let inQuotes = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"'
        i++
      }
      else {
        inQuotes = !inQuotes
      }
      continue
    }
    if (ch === ',' && !inQuotes) {
      cells.push(current.trim())
      current = ''
      continue
    }
    current += ch
  }
  cells.push(current.trim())
  return cells
}

function stripCategoryLabel(value: string): string {
  const id = parseRefId(value)
  if (!id) return value.trim()
  return value.replace(new RegExp(`\\(\\s*${id}\\s*\\)\\s*$`, 'i'), '').trim()
}

export type ParsedImportRow =
  | { ok: true; row: number; data: ImportLinksRow }
  | { ok: false; row: number; message: string }

function mapRowCells(
  keys: Array<ColumnKey | null>,
  cells: string[],
): Record<string, string | null> {
  const raw: Record<string, string | null> = {}
  for (let c = 0; c < keys.length; c++) {
    const key = keys[c]
    if (!key || key === 'skip') continue
    const value = cells[c]?.trim() ?? ''
    raw[key] = value === '' ? null : value
  }
  return raw
}

function buildImportRow(raw: Record<string, string | null>): ImportLinksRow | { error: string } {
  const id = raw.id ? parseRefId(raw.id) : undefined
  const projectId = raw.projectId ? parseRefId(raw.projectId) : undefined

  let categoryId: string | null | undefined
  let categoryName: string | null | undefined
  if (raw.categoryId) {
    categoryId = parseRefId(raw.categoryId) ?? null
    if (!categoryId) {
      categoryName = stripCategoryLabel(raw.categoryId) || null
    }
    else {
      const label = stripCategoryLabel(raw.categoryId)
      categoryName = label || null
    }
  }
  else if (raw.categoryName) {
    categoryId = parseRefId(raw.categoryName) ?? null
    categoryName = categoryId ? stripCategoryLabel(raw.categoryName) || null : raw.categoryName
  }

  let checkInterval: ImportLinksRow['checkInterval']
  if (raw.checkInterval) {
    const token = parseRefToken(raw.checkInterval)
    const parsed = checkIntervalSchema.safeParse(token)
    if (!parsed.success) {
      return { error: `Invalid checkInterval: ${raw.checkInterval}` }
    }
    checkInterval = parsed.data
  }

  const parsed = importLinksRowSchema.safeParse({
    id,
    projectId,
    sourceUrl: raw.sourceUrl,
    targetUrl: raw.targetUrl,
    expectedAnchor: raw.expectedAnchor,
    categoryId,
    categoryName,
    checkInterval,
  })
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Invalid row' }
  }
  return parsed.data
}

/** Parse CSV or TSV-like text into validated import rows (max 500). */
export function parseLinkImportText(text: string): ParsedImportRow[] {
  const lines = text
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean)

  if (lines.length === 0) return []

  const headerCells = splitCsvLine(lines[0]!)
  const mapped = headerCells.map(h => HEADER_ALIASES[normalizeHeader(h)] ?? null)
  const hasHeader = mapped.some(m => m != null)

  const start = hasHeader ? 1 : 0
  const keys: Array<ColumnKey | null> = hasHeader
    ? mapped
    : ['sourceUrl', 'targetUrl', 'expectedAnchor', 'categoryName', 'checkInterval']

  const out: ParsedImportRow[] = []
  const dataLines = lines.slice(start).slice(0, 500)

  for (let i = 0; i < dataLines.length; i++) {
    const rowNum = start + i + 1
    const cells = splitCsvLine(dataLines[i]!)
    const raw = mapRowCells(keys, cells)
    // Skip blank template padding rows
    if (!raw.sourceUrl && !raw.targetUrl && !raw.id) continue
    const built = buildImportRow(raw)
    if ('error' in built) {
      out.push({ ok: false, row: rowNum, message: built.error })
      continue
    }
    out.push({ ok: true, row: rowNum, data: built })
  }

  return out
}

/** Parse a matrix of sheet cells (first row = header) into import rows. */
export function parseLinkImportMatrix(values: string[][]): ParsedImportRow[] {
  if (values.length === 0) return []
  const csv = values
    .map(row =>
      row
        .map((cell) => {
          const s = String(cell ?? '')
          return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
        })
        .join(','),
    )
    .join('\n')
  return parseLinkImportText(csv)
}

export function linksToCsv(
  rows: Array<{
    id?: string
    project?: string | null
    sourceUrl: string
    targetUrl: string
    expectedAnchor: string | null
    category?: string | null
    categoryName?: string | null
    checkInterval: string
    status?: string
  }>,
): string {
  const header = 'id,project,category,sourceUrl,targetUrl,expectedAnchor,checkInterval'
  const escape = (v: string) => {
    if (/[",\n]/.test(v)) return `"${v.replace(/"/g, '""')}"`
    return v
  }
  const lines = rows.map(r =>
    [
      r.id ?? '',
      r.project ?? '',
      r.category ?? r.categoryName ?? '',
      r.sourceUrl,
      r.targetUrl,
      r.expectedAnchor ?? '',
      r.checkInterval,
    ]
      .map(escape)
      .join(','),
  )
  return [header, ...lines].join('\n')
}
