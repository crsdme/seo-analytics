import ExcelJS from 'exceljs'
import { formatRef, type CheckInterval } from '@seo/shared'

const HIDDEN_SHEET_NAME = 'hidden'
const VALIDATION_ROW_END = 1000

const INTERVAL_LABELS: Record<CheckInterval, { ru: string; en: string }> = {
  hourly: { ru: 'Каждый час', en: 'Hourly' },
  daily: { ru: 'Ежедневно', en: 'Daily' },
  weekly: { ru: 'Еженедельно', en: 'Weekly' },
  manual: { ru: 'Вручную', en: 'Manual' },
}

export type WorkbookProject = { id: string; name: string }
export type WorkbookCategory = { id: string; name: string; projectId: string }
export type WorkbookLinkRow = {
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

function getExcelColumnLetter(colIndex: number): string {
  let letter = ''
  let n = colIndex
  while (n > 0) {
    letter = String.fromCharCode(65 + ((n - 1) % 26)) + letter
    n = Math.floor((n - 1) / 26)
  }
  return letter
}

function createHiddenColumnAllocator() {
  let next = 1
  return () => getExcelColumnLetter(next++)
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

function addHiddenListWithValidation(params: {
  sheet: ExcelJS.Worksheet
  hiddenSheet: ExcelJS.Worksheet
  columnLetter: string
  columnKey: string
  values: string[]
}) {
  const { sheet, hiddenSheet, columnLetter, columnKey, values } = params
  setHiddenColumnValues(hiddenSheet, columnLetter, values)
  const formulaRange = `${HIDDEN_SHEET_NAME}!$${columnLetter}$1:$${columnLetter}$${Math.max(values.length, 1)}`
  applyListValidation(sheet, columnKey, formulaRange)
}

export function intervalRef(interval: CheckInterval, lang: 'ru' | 'en' = 'ru'): string {
  return formatRef(INTERVAL_LABELS[interval][lang], interval)
}

export async function buildLinksWorkbook(params: {
  projects: WorkbookProject[]
  categories: WorkbookCategory[]
  links: WorkbookLinkRow[]
  lang?: 'ru' | 'en'
}): Promise<Buffer> {
  const lang = params.lang ?? 'ru'
  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet('Links')
  const nextHiddenCol = createHiddenColumnAllocator()

  sheet.columns = [
    { header: 'id', key: 'id', width: 38 },
    { header: 'project', key: 'project', width: 28 },
    { header: 'category', key: 'category', width: 28 },
    { header: 'sourceUrl', key: 'sourceUrl', width: 40 },
    { header: 'targetUrl', key: 'targetUrl', width: 40 },
    { header: 'expectedAnchor', key: 'expectedAnchor', width: 24 },
    { header: 'checkInterval', key: 'checkInterval', width: 22 },
  ]

  for (const link of params.links) {
    sheet.addRow({
      id: link.id,
      project: formatRef(link.projectName, link.projectId),
      category: link.categoryId
        ? formatRef(link.categoryName ?? 'NO_NAME', link.categoryId)
        : '',
      sourceUrl: link.sourceUrl,
      targetUrl: link.targetUrl,
      expectedAnchor: link.expectedAnchor ?? '',
      checkInterval: intervalRef(link.checkInterval, lang),
    })
  }

  // Ensure validation covers empty template rows even with no data
  if (params.links.length === 0) {
    for (let i = 0; i < 20; i++) sheet.addRow({})
  }

  const hiddenSheet = workbook.addWorksheet(HIDDEN_SHEET_NAME)
  hiddenSheet.state = 'veryHidden'

  addHiddenListWithValidation({
    sheet,
    hiddenSheet,
    columnLetter: nextHiddenCol(),
    columnKey: 'project',
    values: params.projects.map(p => formatRef(p.name, p.id)),
  })

  addHiddenListWithValidation({
    sheet,
    hiddenSheet,
    columnLetter: nextHiddenCol(),
    columnKey: 'category',
    values: params.categories.map(c => formatRef(c.name, c.id)),
  })

  addHiddenListWithValidation({
    sheet,
    hiddenSheet,
    columnLetter: nextHiddenCol(),
    columnKey: 'checkInterval',
    values: (Object.keys(INTERVAL_LABELS) as CheckInterval[]).map(k => intervalRef(k, lang)),
  })

  const buffer = await workbook.xlsx.writeBuffer()
  return Buffer.from(buffer as ArrayBuffer)
}

function cellToString(value: ExcelJS.CellValue): string {
  if (value == null) return ''
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value)
  }
  if (value instanceof Date) return value.toISOString()
  if (typeof value === 'object') {
    if ('richText' in value && Array.isArray(value.richText)) {
      return value.richText.map(part => part.text).join('')
    }
    if ('text' in value && typeof value.text === 'string') return value.text
    if ('hyperlink' in value) {
      const link = value as ExcelJS.CellHyperlinkValue
      return String(link.text ?? link.hyperlink ?? '')
    }
    if ('result' in value) return String(value.result ?? '')
    if ('formula' in value) return String((value as ExcelJS.CellFormulaValue).result ?? '')
  }
  return String(value)
}

export async function workbookToRows(buffer: Buffer): Promise<string[][]> {
  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.load(buffer as unknown as ExcelJS.Buffer)
  const rows: string[][] = []
  for (const sheet of workbook.worksheets) {
    if (sheet.name.toLowerCase() === HIDDEN_SHEET_NAME) continue
    sheet.eachRow({ includeEmpty: false }, (row) => {
      const values: string[] = []
      row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
        while (values.length < colNumber - 1) values.push('')
        values.push(cellToString(cell.value))
      })
      if (values.some(v => v.trim() !== '')) rows.push(values)
    })
  }
  return rows
}
