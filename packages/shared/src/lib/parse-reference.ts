/**
 * Stage 20 — reference parse conventions.
 *
 * Google Doc (`text/plain` export):
 * - meta_source: labeled lines `title:`, `description:`|`meta_description:`, `h1:` (case-insensitive)
 * - text_source: full plain text → collapse whitespace → hash/excerpt
 *
 * Google Sheet (first sheet A:Z):
 * - meta_source: header row with title / description|meta_description / h1
 *   and optional url|path to match the site page; if no url column and one data row, use it
 * - text_source: join all non-empty cells with spaces → same hash/excerpt
 */

export const REFERENCE_EXCERPT_MAX = 4000

export type ReferenceMetaFields = {
  title: string | null
  metaDescription: string | null
  h1: string | null
}

export function collapseReferenceWs(value: string): string {
  return value.replace(/\s+/g, ' ').trim()
}

function normalizeKey(raw: string): string {
  return raw.trim().toLowerCase().replace(/[\s_-]+/g, '_')
}

function emptyToNull(value: string | null | undefined): string | null {
  if (value == null) return null
  const collapsed = collapseReferenceWs(value)
  return collapsed || null
}

/** Parse labeled meta lines from a Doc export (or any plain text). */
export function parseReferenceMetaFromText(text: string): ReferenceMetaFields {
  const result: ReferenceMetaFields = { title: null, metaDescription: null, h1: null }
  for (const line of text.split(/\r?\n/)) {
    const match = line.match(/^\s*([^:]+)\s*:\s*(.*)$/)
    if (!match) continue
    const key = normalizeKey(match[1] ?? '')
    const value = emptyToNull(match[2])
    if (!value) continue
    if (key === 'title' && result.title == null) result.title = value
    else if (
      (key === 'description' || key === 'meta_description' || key === 'metadescription')
      && result.metaDescription == null
    ) {
      result.metaDescription = value
    }
    else if (key === 'h1' && result.h1 == null) result.h1 = value
  }
  return result
}

function headerIndex(headers: string[], aliases: string[]): number {
  const normalized = headers.map(h => normalizeKey(h))
  for (const alias of aliases) {
    const idx = normalized.indexOf(alias)
    if (idx >= 0) return idx
  }
  return -1
}

function cell(row: string[], index: number): string | null {
  if (index < 0) return null
  return emptyToNull(row[index] ?? '')
}

/**
 * Parse meta from a Sheet grid. Prefer a row matching `pageUrl` / `pagePath`
 * when a url/path column exists; otherwise use the single data row if present.
 */
export function parseReferenceMetaFromSheet(
  rows: string[][],
  pageUrl: string,
  pagePath: string,
): ReferenceMetaFields {
  const empty: ReferenceMetaFields = { title: null, metaDescription: null, h1: null }
  if (rows.length < 2) {
    // No header — treat first row as values in order title, description, h1
    const only = rows[0]
    if (!only) return empty
    return {
      title: emptyToNull(only[0]),
      metaDescription: emptyToNull(only[1]),
      h1: emptyToNull(only[2]),
    }
  }

  const headers = rows[0] ?? []
  const titleIdx = headerIndex(headers, ['title', 'seo_title'])
  const descIdx = headerIndex(headers, ['description', 'meta_description', 'desc'])
  const h1Idx = headerIndex(headers, ['h1'])
  const urlIdx = headerIndex(headers, ['url', 'page_url', 'pageurl'])
  const pathIdx = headerIndex(headers, ['path', 'page_path', 'pagepath'])

  const dataRows = rows.slice(1).filter(r => r.some(c => collapseReferenceWs(c ?? '').length > 0))
  if (dataRows.length === 0) return empty

  const normUrl = pageUrl.trim().toLowerCase()
  const normPath = pagePath.trim().toLowerCase()

  let chosen = dataRows[0]!
  if (urlIdx >= 0 || pathIdx >= 0) {
    const matched = dataRows.find((row) => {
      const rowUrl = (row[urlIdx] ?? '').trim().toLowerCase()
      const rowPath = (row[pathIdx] ?? '').trim().toLowerCase()
      if (urlIdx >= 0 && rowUrl && (rowUrl === normUrl || normUrl.endsWith(rowUrl) || rowUrl.endsWith(normUrl))) {
        return true
      }
      if (pathIdx >= 0 && rowPath && (rowPath === normPath || normPath.endsWith(rowPath))) {
        return true
      }
      return false
    })
    if (matched) chosen = matched
    else if (dataRows.length !== 1) return empty
  }
  else if (dataRows.length !== 1) {
    // Ambiguous multi-row sheet without url — refuse to guess
    return empty
  }

  return {
    title: cell(chosen, titleIdx >= 0 ? titleIdx : 0),
    metaDescription: cell(chosen, descIdx >= 0 ? descIdx : 1),
    h1: cell(chosen, h1Idx >= 0 ? h1Idx : 2),
  }
}

/** Flatten sheet cells into a single text blob for hashing. */
export function sheetRowsToText(rows: string[][]): string {
  const parts: string[] = []
  for (const row of rows) {
    for (const cellValue of row) {
      const v = collapseReferenceWs(cellValue ?? '')
      if (v) parts.push(v)
    }
  }
  return parts.join(' ')
}

export function compareReferenceField(
  expected: string | null | undefined,
  live: string | null | undefined,
): boolean | null {
  if (expected == null || expected === '' || live == null || live === '') return null
  return collapseReferenceWs(expected) === collapseReferenceWs(live)
}

export function compareReferenceHash(
  expected: string | null | undefined,
  live: string | null | undefined,
): boolean | null {
  if (!expected || !live) return null
  return expected === live
}

export type TextCoverageResult = {
  /** True when collapsed expected is a substring of collapsed live. */
  match: boolean | null
  /** 0–100: share of expected length covered when match; 0 on miss; null if either side empty. */
  coveragePct: number | null
}

/**
 * Primary text compare for Stage 20.1: эталон должен содержаться в live
 * (UI chrome on the page no longer forces a hard mismatch).
 */
export function computeTextCoverage(
  expected: string | null | undefined,
  live: string | null | undefined,
): TextCoverageResult {
  const exp = expected == null ? '' : collapseReferenceWs(expected)
  const liv = live == null ? '' : collapseReferenceWs(live)
  if (!exp || !liv) return { match: null, coveragePct: null }
  if (liv.includes(exp)) {
    return { match: true, coveragePct: 100 }
  }
  // Partial: longest common substring ratio vs expected length (cheap sliding window on words)
  const expWords = exp.split(' ').filter(Boolean)
  if (expWords.length === 0) return { match: null, coveragePct: null }
  let best = 0
  for (let start = 0; start < expWords.length; start++) {
    for (let end = expWords.length; end > start; end--) {
      const slice = expWords.slice(start, end).join(' ')
      if (slice.length < best) break
      if (liv.includes(slice)) {
        best = Math.max(best, slice.length)
        break
      }
    }
  }
  const coveragePct = Math.min(100, Math.round((best / exp.length) * 100))
  return { match: false, coveragePct }
}
