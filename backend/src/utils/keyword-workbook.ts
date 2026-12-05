import ExcelJS from 'exceljs'
import { formatRef, type KeywordSegmentRef } from '@seo/shared'

const HIDDEN_SHEET_NAME = 'hidden'
const VALIDATION_ROW_END = 1000

export type KeywordWorkbookProject = { id: string; name: string }
export type KeywordWorkbookSegment = { id: string; name: string; projectId: string }
export type KeywordWorkbookLocale = { code: string; name: string }
export type KeywordWorkbookRow = {
  id: string
  projectId: string
  projectName: string
  phrase: string
  locale: string | null
  frequency: number | null
  segments: KeywordSegmentRef[]
  priority: number
}

function getExcelColumnLetter(colIndex: number): string {
  let letter = ''
  let n = colIndex
  while (n > 0) {
    letter = String.fromCharCode(65 + ((n - 1) % 26)) + letter
    n = Math.floor((n - 1) / 26)
  }
  return letter
}

function setHiddenColumnValues(
  hiddenSheet: ExcelJS.Worksheet,
  columnLetter: string,
  values: string[],
) {
  for (const [i, v] of values.entries()) {
    hiddenSheet.getCell(`${columnLetter}${i + 1}`).value = v
  }
}

function applyListValidation(
  sheet: ExcelJS.Worksheet,
  columnKey: string,
  formulaRange: string,
) {
  const colIndex = sheet.columns.findIndex(c => c.key === columnKey) + 1
  if (colIndex <= 0) return
  const rowEnd = Math.max(sheet.rowCount, VALIDATION_ROW_END)
  for (let r = 2; r <= rowEnd; r++) {
    sheet.getCell(r, colIndex).dataValidation = {
      type: 'list',
      allowBlank: true,
      formulae: [formulaRange],
      showErrorMessage: true,
      errorTitle: 'Invalid value',
      error: 'Pick a value from the list',
    }
  }
}

function formatLocaleCell(
  locale: string | null,
  localesByCode: Map<string, KeywordWorkbookLocale>,
): string {
  if (!locale) return ''
  const lang = localesByCode.get(locale.toLowerCase())
  return lang ? formatRef(lang.name, lang.code) : locale
}

export async function buildKeywordsWorkbook(params: {
  projects: KeywordWorkbookProject[]
  segments: KeywordWorkbookSegment[]
  locales: KeywordWorkbookLocale[]
  keywords: KeywordWorkbookRow[]
}): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet('Keywords')
  const localesByCode = new Map(
    params.locales.map(l => [l.code.toLowerCase(), l]),
  )

  sheet.columns = [
    { header: 'id', key: 'id', width: 38 },
    { header: 'project', key: 'project', width: 28 },
    { header: 'phrase', key: 'phrase', width: 40 },
    { header: 'frequency', key: 'frequency', width: 12 },
    { header: 'segment', key: 'segment', width: 40 },
    { header: 'locale', key: 'locale', width: 18 },
    { header: 'priority', key: 'priority', width: 10 },
  ]

  for (const row of params.keywords) {
    sheet.addRow({
      id: row.id,
      project: formatRef(row.projectName, row.projectId),
      phrase: row.phrase,
      frequency: row.frequency ?? '',
      segment: row.segments.length > 0
        ? row.segments.map(s => formatRef(s.name, s.id)).join('; ')
        : '',
      locale: formatLocaleCell(row.locale, localesByCode),
      priority: row.priority,
    })
  }

  if (params.keywords.length === 0) {
    for (let i = 0; i < 20; i++) sheet.addRow({})
  }

  const hiddenSheet = workbook.addWorksheet(HIDDEN_SHEET_NAME)
  hiddenSheet.state = 'veryHidden'

  const projectCol = getExcelColumnLetter(1)
  setHiddenColumnValues(
    hiddenSheet,
    projectCol,
    params.projects.map(p => formatRef(p.name, p.id)),
  )
  applyListValidation(
    sheet,
    'project',
    `${HIDDEN_SHEET_NAME}!$${projectCol}$1:$${projectCol}$${Math.max(params.projects.length, 1)}`,
  )

  const segmentCol = getExcelColumnLetter(2)
  setHiddenColumnValues(
    hiddenSheet,
    segmentCol,
    params.segments.map(s => formatRef(s.name, s.id)),
  )
  // Template rows keep single-select validation; multi values use "; " on export/import.
  if (params.keywords.length === 0) {
    applyListValidation(
      sheet,
      'segment',
      `${HIDDEN_SHEET_NAME}!$${segmentCol}$1:$${segmentCol}$${Math.max(params.segments.length, 1)}`,
    )
  }

  const localeCol = getExcelColumnLetter(3)
  setHiddenColumnValues(
    hiddenSheet,
    localeCol,
    params.locales.map(l => formatRef(l.name, l.code)),
  )
  applyListValidation(
    sheet,
    'locale',
    `${HIDDEN_SHEET_NAME}!$${localeCol}$1:$${localeCol}$${Math.max(params.locales.length, 1)}`,
  )

  const buffer = await workbook.xlsx.writeBuffer()
  return Buffer.from(buffer as ArrayBuffer)
}
