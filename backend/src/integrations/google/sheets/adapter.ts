import { google } from 'googleapis'
import type { sheets_v4 } from 'googleapis'
import type { OAuth2Client } from 'google-auth-library'
import { AppError } from '../../../utils/errors.js'
import { hasSheetsReadScope, hasSheetsWriteScope } from '../scopes.js'

function sheetsErrorMessage(err: unknown): string {
  if (err && typeof err === 'object') {
    const cause = (err as { cause?: { message?: string } }).cause
    if (cause?.message) return cause.message
    const errors = (err as { response?: { data?: { error?: { message?: string } } } }).response?.data?.error
    if (errors?.message) return errors.message
    if (err instanceof Error && err.message) return err.message
  }
  return 'Google Sheets request failed'
}

async function resolveSheetRange(
  sheets: ReturnType<typeof google.sheets>,
  spreadsheetId: string,
  range?: string,
): Promise<string> {
  let resolved = (range ?? '').trim()
  if (!resolved) {
    const meta = await sheets.spreadsheets.get({
      spreadsheetId,
      fields: 'sheets.properties.title',
    })
    const title = meta.data.sheets?.[0]?.properties?.title ?? 'Sheet1'
    resolved = `'${title.replace(/'/g, "''")}'!A:Z`
  }
  else if (!resolved.includes('!')) {
    const meta = await sheets.spreadsheets.get({
      spreadsheetId,
      fields: 'sheets.properties.title',
    })
    const title = meta.data.sheets?.[0]?.properties?.title ?? 'Sheet1'
    resolved = `'${title.replace(/'/g, "''")}'!${resolved}`
  }
  return resolved
}

function requireWrite(scopes: string[]) {
  if (!hasSheetsWriteScope(scopes)) {
    throw new AppError(
      'Reconnect Google with Sheets write scope (spreadsheets) to create/update Sheets',
      400,
    )
  }
}

export type SheetTabMeta = {
  sheetId: number
  title: string
  index: number
}

export type MasterTabFormatOptions = {
  sheetId: number
  /** Number of header + data rows written (incl. header). */
  rowCount: number
  /** Number of columns (Index=5, section tabs=4). */
  columnCount: number
  /** 0-based index of the status column for soft color fills. */
  statusColumnIndex: number
  /** Status cell values aligned with data rows (excluding header). */
  statusValues: string[]
  /**
   * 0-based column that holds clickable links (Index/section `sheet`/`link`).
   * Excluded from blanket textFormat so later hyperlink styling is not wiped.
   */
  linkColumnIndex?: number
}

export type HyperlinkCell = {
  /** 0-based row (0 = header). */
  rowIndex: number
  /** 0-based column. */
  columnIndex: number
  /** Visible anchor text (easy to copy). */
  label: string
  url: string
}

export function createSheetsAdapter(client: OAuth2Client, scopes: string[]) {
  if (!hasSheetsReadScope(scopes)) {
    throw new AppError('Reconnect Google with Sheets scope', 400)
  }

  const sheets = google.sheets({ version: 'v4', auth: client })

  async function batchUpdate(
    spreadsheetId: string,
    requests: sheets_v4.Schema$Request[],
  ): Promise<void> {
    if (requests.length === 0) return
    requireWrite(scopes)
    try {
      await sheets.spreadsheets.batchUpdate({
        spreadsheetId,
        requestBody: { requests },
      })
    }
    catch (err) {
      throw new AppError(sheetsErrorMessage(err), 400)
    }
  }

  async function listTabs(spreadsheetId: string): Promise<SheetTabMeta[]> {
    try {
      const res = await sheets.spreadsheets.get({
        spreadsheetId,
        fields: 'sheets.properties(sheetId,title,index)',
      })
      return (res.data.sheets ?? [])
        .map((s) => {
          const p = s.properties
          if (p?.sheetId == null || !p.title) return null
          return {
            sheetId: p.sheetId,
            title: p.title,
            index: p.index ?? 0,
          } satisfies SheetTabMeta
        })
        .filter((t): t is SheetTabMeta => t != null)
    }
    catch (err) {
      throw new AppError(sheetsErrorMessage(err), 400)
    }
  }

  return {
    /** Create a spreadsheet via Sheets API (more reliable than Drive create for values.*). */
    async createSpreadsheet(title: string): Promise<{ id: string; title: string }> {
      requireWrite(scopes)
      try {
        const res = await sheets.spreadsheets.create({
          requestBody: { properties: { title } },
          fields: 'spreadsheetId,properties.title',
        })
        const id = res.data.spreadsheetId
        if (!id) throw new AppError('Failed to create Spreadsheet', 500)
        return { id, title: res.data.properties?.title ?? title }
      }
      catch (err) {
        if (err instanceof AppError) throw err
        throw new AppError(sheetsErrorMessage(err), 400)
      }
    },

    async readRange(spreadsheetId: string, range?: string): Promise<string[][]> {
      try {
        const resolved = await resolveSheetRange(sheets, spreadsheetId, range)
        const res = await sheets.spreadsheets.values.get({
          spreadsheetId,
          range: resolved,
        })
        return (res.data.values as string[][] | undefined) ?? []
      }
      catch (err) {
        throw new AppError(sheetsErrorMessage(err), 400)
      }
    },

    /** Spreadsheet locale (e.g. `ru_RU`) — needed for formula argument separators. */
    async getLocale(spreadsheetId: string): Promise<string | null> {
      try {
        const res = await sheets.spreadsheets.get({
          spreadsheetId,
          fields: 'properties.locale',
        })
        return res.data.properties?.locale ?? null
      }
      catch (err) {
        throw new AppError(sheetsErrorMessage(err), 400)
      }
    },

    listTabs,

    /**
     * Ensure spreadsheet has exactly these tab titles (in order).
     * Creates missing, renames leftovers when possible, deletes extras.
     */
    async ensureTabs(
      spreadsheetId: string,
      titles: string[],
    ): Promise<Map<string, SheetTabMeta>> {
      requireWrite(scopes)
      if (titles.length === 0) {
        throw new AppError('At least one sheet tab is required', 400)
      }

      let tabs = await listTabs(spreadsheetId)
      const desiredLower = titles.map(t => t.toLowerCase())
      const byLower = new Map(tabs.map(t => [t.title.toLowerCase(), t]))

      const createRequests: sheets_v4.Schema$Request[] = []
      for (const title of titles) {
        if (!byLower.has(title.toLowerCase())) {
          createRequests.push({
            addSheet: {
              properties: { title },
            },
          })
        }
      }
      if (createRequests.length > 0) {
        await batchUpdate(spreadsheetId, createRequests)
        tabs = await listTabs(spreadsheetId)
      }

      // Map desired titles → existing tabs; rename surplus tabs into missing names if needed
      byLower.clear()
      for (const t of tabs) byLower.set(t.title.toLowerCase(), t)

      const renameRequests: sheets_v4.Schema$Request[] = []
      const unused = tabs.filter(t => !desiredLower.includes(t.title.toLowerCase()))
      for (const title of titles) {
        if (byLower.has(title.toLowerCase())) continue
        const donor = unused.shift()
        if (!donor) break
        renameRequests.push({
          updateSheetProperties: {
            properties: { sheetId: donor.sheetId, title },
            fields: 'title',
          },
        })
        byLower.delete(donor.title.toLowerCase())
        byLower.set(title.toLowerCase(), { ...donor, title })
      }
      if (renameRequests.length > 0) {
        await batchUpdate(spreadsheetId, renameRequests)
        tabs = await listTabs(spreadsheetId)
      }

      // Delete extras (keep ≥1 sheet — Google requirement)
      tabs = await listTabs(spreadsheetId)
      const keepIds = new Set(
        titles
          .map(title => tabs.find(t => t.title.toLowerCase() === title.toLowerCase())?.sheetId)
          .filter((id): id is number => id != null),
      )
      const deleteRequests: sheets_v4.Schema$Request[] = []
      for (const tab of tabs) {
        if (keepIds.has(tab.sheetId)) continue
        deleteRequests.push({ deleteSheet: { sheetId: tab.sheetId } })
      }
      if (deleteRequests.length > 0 && tabs.length - deleteRequests.length >= titles.length) {
        await batchUpdate(spreadsheetId, deleteRequests)
        tabs = await listTabs(spreadsheetId)
      }

      // Reorder to match titles
      const reorder: sheets_v4.Schema$Request[] = []
      for (let i = 0; i < titles.length; i++) {
        const tab = tabs.find(t => t.title.toLowerCase() === titles[i]!.toLowerCase())
        if (!tab) continue
        if (tab.index === i) continue
        reorder.push({
          updateSheetProperties: {
            properties: { sheetId: tab.sheetId, index: i },
            fields: 'index',
          },
        })
      }
      if (reorder.length > 0) {
        await batchUpdate(spreadsheetId, reorder)
        tabs = await listTabs(spreadsheetId)
      }

      const result = new Map<string, SheetTabMeta>()
      for (const title of titles) {
        const tab = tabs.find(t => t.title.toLowerCase() === title.toLowerCase())
        if (!tab) {
          throw new AppError(`Failed to ensure Master tab "${title}"`, 500)
        }
        result.set(title, tab)
      }
      return result
    },

    async writeRange(
      spreadsheetId: string,
      range: string,
      values: string[][],
      options?: { valueInputOption?: 'RAW' | 'USER_ENTERED' },
    ): Promise<void> {
      requireWrite(scopes)
      try {
        const resolved = await resolveSheetRange(sheets, spreadsheetId, range)
        await sheets.spreadsheets.values.update({
          spreadsheetId,
          range: resolved,
          valueInputOption: options?.valueInputOption ?? 'RAW',
          requestBody: { values },
        })
      }
      catch (err) {
        throw new AppError(sheetsErrorMessage(err), 400)
      }
    },

    /** Clear cells so a smaller republish does not leave stale tail rows. */
    async clearRange(spreadsheetId: string, range?: string): Promise<void> {
      requireWrite(scopes)
      try {
        const resolved = await resolveSheetRange(sheets, spreadsheetId, range)
        await sheets.spreadsheets.values.clear({
          spreadsheetId,
          range: resolved,
        })
      }
      catch (err) {
        throw new AppError(sheetsErrorMessage(err), 400)
      }
    },

    /**
     * Set whole-cell hyperlinks with a friendly anchor label (not a HYPERLINK formula).
     * Call after formatMasterTab so blanket textFormat does not wipe the link.
     */
    async setHyperlinkCells(
      spreadsheetId: string,
      sheetId: number,
      cells: HyperlinkCell[],
    ): Promise<void> {
      requireWrite(scopes)
      if (cells.length === 0) return

      const requests: sheets_v4.Schema$Request[] = cells.map(cell => ({
        updateCells: {
          range: {
            sheetId,
            startRowIndex: cell.rowIndex,
            endRowIndex: cell.rowIndex + 1,
            startColumnIndex: cell.columnIndex,
            endColumnIndex: cell.columnIndex + 1,
          },
          rows: [{
            values: [{
              userEnteredValue: { stringValue: cell.label },
              textFormatRuns: [{
                startIndex: 0,
                format: {
                  link: { uri: cell.url },
                  foregroundColor: { red: 0.06, green: 0.47, blue: 0.84 },
                  underline: true,
                },
              }],
              userEnteredFormat: {
                textFormat: { fontSize: 10 },
                verticalAlignment: 'MIDDLE',
              },
            }],
          }],
          fields: 'userEnteredValue,textFormatRuns,userEnteredFormat(textFormat,verticalAlignment)',
        },
      }))

      await batchUpdate(spreadsheetId, requests)
    },

    /** Light Master-tab formatting: freeze header, bold header, widths, status tint. */
    async formatMasterTab(
      spreadsheetId: string,
      options: MasterTabFormatOptions,
    ): Promise<void> {
      requireWrite(scopes)
      const {
        sheetId,
        rowCount,
        columnCount,
        statusColumnIndex,
        statusValues,
        linkColumnIndex,
      } = options
      const endRow = Math.max(rowCount, 1)
      const endCol = Math.max(columnCount, 1)

      const dataFormatRanges: Array<{
        startColumnIndex: number
        endColumnIndex: number
      }> = []
      if (endRow > 1) {
        if (linkColumnIndex == null || linkColumnIndex < 0 || linkColumnIndex >= endCol) {
          dataFormatRanges.push({ startColumnIndex: 0, endColumnIndex: endCol })
        }
        else {
          if (linkColumnIndex > 0) {
            dataFormatRanges.push({ startColumnIndex: 0, endColumnIndex: linkColumnIndex })
          }
          if (linkColumnIndex + 1 < endCol) {
            dataFormatRanges.push({
              startColumnIndex: linkColumnIndex + 1,
              endColumnIndex: endCol,
            })
          }
        }
      }

      const requests: sheets_v4.Schema$Request[] = [
        {
          updateSheetProperties: {
            properties: {
              sheetId,
              gridProperties: { frozenRowCount: 1 },
            },
            fields: 'gridProperties.frozenRowCount',
          },
        },
        {
          repeatCell: {
            range: {
              sheetId,
              startRowIndex: 0,
              endRowIndex: 1,
              startColumnIndex: 0,
              endColumnIndex: endCol,
            },
            cell: {
              userEnteredFormat: {
                backgroundColor: { red: 0.95, green: 0.96, blue: 0.97 },
                textFormat: { bold: true, fontSize: 10 },
                horizontalAlignment: 'LEFT',
                verticalAlignment: 'MIDDLE',
              },
            },
            fields: 'userEnteredFormat(backgroundColor,textFormat,horizontalAlignment,verticalAlignment)',
          },
        },
        // Soft base format for data rows (skip link column — hyperlinks applied separately)
        ...dataFormatRanges.map(colRange => ({
          repeatCell: {
            range: {
              sheetId,
              startRowIndex: 1,
              endRowIndex: endRow,
              startColumnIndex: colRange.startColumnIndex,
              endColumnIndex: colRange.endColumnIndex,
            },
            cell: {
              userEnteredFormat: {
                textFormat: { fontSize: 10 },
                verticalAlignment: 'MIDDLE',
              },
            },
            fields: 'userEnteredFormat(textFormat,verticalAlignment)',
          },
        } satisfies sheets_v4.Schema$Request)),
        // Column widths: Index = section/sheet/status/updatedAt/items; section = label/link/status/updatedAt
        ...Array.from({ length: endCol }, (_, i) => {
          const pixelSize = endCol === 5
            ? [120, 140, 130, 200, 280][i]
            : [280, 420, 130, 200][i]
          return {
            updateDimensionProperties: {
              range: {
                sheetId,
                dimension: 'COLUMNS',
                startIndex: i,
                endIndex: i + 1,
              },
              properties: { pixelSize: pixelSize ?? 160 },
              fields: 'pixelSize',
            },
          } satisfies sheets_v4.Schema$Request
        }),
        {
          updateDimensionProperties: {
            range: {
              sheetId,
              dimension: 'ROWS',
              startIndex: 0,
              endIndex: 1,
            },
            properties: { pixelSize: 28 },
            fields: 'pixelSize',
          },
        },
      ]

      // Status tint per data row
      for (let i = 0; i < statusValues.length; i++) {
        const status = statusValues[i] ?? ''
        const color = statusColor(status)
        if (!color) continue
        requests.push({
          repeatCell: {
            range: {
              sheetId,
              startRowIndex: i + 1,
              endRowIndex: i + 2,
              startColumnIndex: statusColumnIndex,
              endColumnIndex: statusColumnIndex + 1,
            },
            cell: {
              userEnteredFormat: {
                backgroundColor: color,
                textFormat: { fontSize: 10 },
              },
            },
            fields: 'userEnteredFormat(backgroundColor,textFormat)',
          },
        })
      }

      await batchUpdate(spreadsheetId, requests)
    },
  }
}

function statusColor(status: string): sheets_v4.Schema$Color | null {
  switch (status) {
    case 'linked':
      return { red: 0.85, green: 0.94, blue: 0.88 } // soft green
    case 'not_published':
      return { red: 0.98, green: 0.95, blue: 0.85 } // soft amber
    case 'missing':
      return { red: 0.98, green: 0.9, blue: 0.9 } // soft red
    default:
      return null
  }
}

export type SheetsAdapter = ReturnType<typeof createSheetsAdapter>
