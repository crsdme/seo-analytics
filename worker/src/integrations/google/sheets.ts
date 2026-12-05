import { google } from 'googleapis'
import { getAuthedOAuthClient, SHEETS_SCOPE, throwGoogleWorkerError } from './oauth.js'

/** Read a range; with no range, reads A:Z of the first sheet. */
export async function readSheetRange(
  connectionId: string,
  spreadsheetId: string,
  range?: string,
): Promise<string[][]> {
  try {
    const client = await getAuthedOAuthClient(connectionId, SHEETS_SCOPE)
    const sheets = google.sheets({ version: 'v4', auth: client })
    let resolved = (range ?? '').trim()
    if (!resolved || !resolved.includes('!')) {
      const meta = await sheets.spreadsheets.get({
        spreadsheetId,
        fields: 'sheets.properties.title',
      })
      const title = meta.data.sheets?.[0]?.properties?.title ?? 'Sheet1'
      const quoted = `'${title.replace(/'/g, "''")}'`
      resolved = resolved ? `${quoted}!${resolved}` : `${quoted}!A:Z`
    }
    const res = await sheets.spreadsheets.values.get({ spreadsheetId, range: resolved })
    return (res.data.values as string[][] | undefined) ?? []
  }
  catch (err) {
    throwGoogleWorkerError(err, 'Google Sheets request failed')
  }
}
