import { importKeywordRowSchema, type ImportKeywordRow } from '../schemas/keyword.js'
import { parseRefId, parseRefToken } from './parse-ref.js'

type ColumnKey =
  | 'id'
  | 'projectId'
  | 'phrase'
  | 'locale'
  | 'frequency'
  | 'segmentId'
  | 'segmentName'
  | 'priority'
  | 'skip'

const HEADER_ALIASES: Record<string, ColumnKey> = {
  id: 'id',
  project: 'projectId',
  projectid: 'projectId',
  project_id: 'projectId',
  phrase: 'phrase',
  keyword: 'phrase',
  key: 'phrase',
  ключ: 'phrase',
  locale: 'locale',
  lang: 'locale',
  language: 'locale',
  frequency: 'frequency',
  freq: 'frequency',
  volume: 'frequency',
  частота: 'frequency',
  segment: 'segmentId',
  segments: 'segmentId',
  segmentid: 'segmentId',
  segment_id: 'segmentId',
  segmentids: 'segmentId',
  segmentname: 'segmentName',
  segment_name: 'segmentName',
  segmentnames: 'segmentName',
  cluster: 'segmentName',
  group: 'segmentName',
  кластер: 'segmentName',
  сегмент: 'segmentId',
  сегменты: 'segmentId',
  priority: 'priority',
  приоритет: 'priority',
  pages: 'skip',
  pagecount: 'skip',
}

const MAX_IMPORT_ROWS = 10000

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

export type ParsedKeywordImportRow =
  | { ok: true; row: number; data: ImportKeywordRow }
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

function parseOptionalInt(value: string | null | undefined): number | null | undefined {
  if (value == null) return undefined
  const normalized = value.replace(/\s/g, '').replace(',', '.')
  if (!normalized) return null
  const n = Number(normalized)
  if (!Number.isFinite(n)) return undefined
  return Math.trunc(n)
}

function stripSegmentLabel(value: string): string {
  const id = parseRefId(value)
  if (!id) return value.trim()
  return value.replace(new RegExp(`\\(\\s*${id}\\s*\\)\\s*$`, 'i'), '').trim()
}

function splitMultiCell(value: string): string[] {
  return value
    .split(/[;|]/)
    .map(part => part.trim())
    .filter(Boolean)
}

function parseSegmentCell(value: string | null | undefined): {
  segmentIds?: string[]
  segmentNames?: string[]
  segmentId?: string | null
  segmentName?: string | null
} {
  if (value == null) return {}
  if (!value.trim()) {
    return { segmentIds: [], segmentNames: [], segmentId: null, segmentName: null }
  }

  const parts = splitMultiCell(value)
  const segmentIds: string[] = []
  const segmentNames: string[] = []

  for (const part of parts) {
    const id = parseRefId(part)
    if (id) {
      segmentIds.push(id)
      const label = stripSegmentLabel(part)
      if (label) segmentNames.push(label)
    }
    else {
      segmentNames.push(part)
    }
  }

  return {
    segmentIds,
    segmentNames,
    segmentId: segmentIds[0] ?? null,
    segmentName: segmentNames[0] ?? null,
  }
}

function buildImportRow(raw: Record<string, string | null>): ImportKeywordRow | { error: string } {
  const id = raw.id ? parseRefId(raw.id) : undefined
  const projectId = raw.projectId ? parseRefId(raw.projectId) : undefined
  const frequency = parseOptionalInt(raw.frequency)
  const priority = parseOptionalInt(raw.priority)

  if (raw.frequency != null && frequency === undefined) {
    return { error: `Invalid frequency: ${raw.frequency}` }
  }
  if (raw.priority != null && priority === undefined) {
    return { error: `Invalid priority: ${raw.priority}` }
  }

  const fromSegmentId = parseSegmentCell(raw.segmentId)
  const fromSegmentName = raw.segmentId == null ? parseSegmentCell(raw.segmentName) : {}
  const segmentIds = fromSegmentId.segmentIds ?? fromSegmentName.segmentIds
  const segmentNames = fromSegmentId.segmentNames ?? fromSegmentName.segmentNames

  const locale = raw.locale == null
    ? null
    : (parseRefToken(raw.locale) ?? null)

  const parsed = importKeywordRowSchema.safeParse({
    id,
    projectId,
    phrase: raw.phrase,
    locale,
    frequency: frequency === undefined ? undefined : frequency,
    segmentIds,
    segmentNames,
    segmentId: fromSegmentId.segmentId ?? fromSegmentName.segmentId,
    segmentName: fromSegmentId.segmentName ?? fromSegmentName.segmentName,
    priority: priority === undefined ? undefined : priority,
  })
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Invalid row' }
  }
  return parsed.data
}

/** Parse CSV/TSV-like text into validated keyword import rows. */
export function parseKeywordImportText(text: string): ParsedKeywordImportRow[] {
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
    : ['phrase', 'frequency', 'segmentName', 'locale', 'priority']

  const out: ParsedKeywordImportRow[] = []
  const dataLines = lines.slice(start).slice(0, MAX_IMPORT_ROWS)

  for (let i = 0; i < dataLines.length; i++) {
    const rowNum = start + i + 1
    const cells = splitCsvLine(dataLines[i]!)
    const raw = mapRowCells(keys, cells)
    if (!raw.phrase && !raw.id) continue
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
export function parseKeywordImportMatrix(values: string[][]): ParsedKeywordImportRow[] {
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
  return parseKeywordImportText(csv)
}
