import { formatRef, type CheckInterval, type KeywordSegmentRef } from '@seo/shared'
import { intervalRef } from '../utils/link-workbook.js'

export type LinksSheetRowSource = {
  id: string
  projectId: string
  projectName: string
  categoryId: string | null
  categoryName: string | null
  sourceUrl: string
  targetUrl: string
  expectedAnchor: string | null
  checkInterval: CheckInterval
}

/** Map a link list row to Links domain Sheet cells (mapping v1). */
export function mapLinkToLinksSheetRow(
  link: LinksSheetRowSource,
  lang: 'ru' | 'en' = 'ru',
): string[] {
  return [
    link.id,
    formatRef(link.projectName, link.projectId),
    link.categoryId
      ? formatRef(link.categoryName ?? 'NO_NAME', link.categoryId)
      : '',
    link.sourceUrl,
    link.targetUrl,
    link.expectedAnchor ?? '',
    intervalRef(link.checkInterval, lang),
  ]
}

export type KeywordsSheetRowSource = {
  id: string
  projectId: string
  projectName: string
  phrase: string
  locale: string | null
  frequency: number | null
  segments: KeywordSegmentRef[]
  priority: number
}

export type KeywordsSheetLocale = { code: string; name: string }

/** Map a keyword list row to Keywords domain Sheet cells (mapping v1). */
export function mapKeywordToKeywordsSheetRow(
  keyword: KeywordsSheetRowSource,
  localesByCode?: Map<string, KeywordsSheetLocale>,
): string[] {
  let localeCell = ''
  if (keyword.locale) {
    const lang = localesByCode?.get(keyword.locale.toLowerCase())
    localeCell = lang ? formatRef(lang.name, lang.code) : keyword.locale
  }
  return [
    keyword.id,
    formatRef(keyword.projectName, keyword.projectId),
    keyword.phrase,
    keyword.frequency == null ? '' : String(keyword.frequency),
    keyword.segments.length > 0
      ? keyword.segments.map(s => formatRef(s.name, s.id)).join('; ')
      : '',
    localeCell,
    String(keyword.priority),
  ]
}

export type TextsSheetRowSource = {
  id: string
  url: string
  path: string
  tzDocUrl: string | null
  textDocUrl: string | null
}

/** Map a site page + Doc attaches to Texts domain Sheet cells (mapping v1). */
export function mapSitePageToTextsSheetRow(page: TextsSheetRowSource): string[] {
  return [
    page.id,
    page.url,
    page.path,
    page.tzDocUrl ?? '',
    page.textDocUrl ?? '',
  ]
}

/** Escape a string for use inside a Sheets formula double-quoted literal. */
export function escapeSheetFormulaString(value: string): string {
  return value.replace(/"/g, '""')
}

/**
 * Formula argument separator depends on spreadsheet locale.
 * Decimal-point locales (en_*, ja_JP, …) use `,`; decimal-comma (ru_RU, de_DE, …) use `;`.
 */
export function sheetFormulaArgSeparator(locale?: string | null): ',' | ';' {
  const normalized = (locale ?? '').replace(/-/g, '_').toLowerCase()
  if (!normalized) return ';'
  if (normalized.startsWith('en')) return ','
  if (
    normalized.startsWith('ja')
    || normalized.startsWith('zh')
    || normalized.startsWith('ko')
    || normalized.startsWith('th')
  ) {
    return ','
  }
  return ';'
}

/** Build a HYPERLINK formula for USER_ENTERED writes (Master index). */
export function sheetHyperlinkFormula(
  url: string,
  label: string,
  argSeparator: ',' | ';' = ';',
): string {
  return `=HYPERLINK("${escapeSheetFormulaString(url)}"${argSeparator}"${escapeSheetFormulaString(label)}")`
}

/** Jump to another tab inside the same spreadsheet (`#gid=`). */
export function sheetTabHyperlinkFormula(
  sheetId: number,
  label: string,
  argSeparator: ',' | ';' = ';',
): string {
  return sheetHyperlinkFormula(`#gid=${sheetId}`, label, argSeparator)
}
