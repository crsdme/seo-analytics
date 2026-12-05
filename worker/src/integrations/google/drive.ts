import { google } from 'googleapis'
import { DRIVE_SCOPE, getAuthedOAuthClient, throwGoogleWorkerError } from './oauth.js'

export const GOOGLE_DOC_MIME = 'application/vnd.google-apps.document'
export const GOOGLE_SHEET_MIME = 'application/vnd.google-apps.spreadsheet'

export { DRIVE_SCOPE }

async function getAuthedDrive(connectionId: string) {
  const client = await getAuthedOAuthClient(connectionId, DRIVE_SCOPE)
  return google.drive({ version: 'v3', auth: client })
}

export async function getFileMeta(connectionId: string, fileId: string) {
  try {
    const drive = await getAuthedDrive(connectionId)
    const res = await drive.files.get({ fileId, fields: 'id,name,mimeType,modifiedTime' })
    return res.data
  }
  catch (err) {
    throwGoogleWorkerError(err, 'Google Drive request failed')
  }
}

/** Docs → export text/plain; other (non-google-apps) files → raw media as text. */
export async function exportText(connectionId: string, fileId: string, mimeType: string): Promise<string> {
  try {
    const drive = await getAuthedDrive(connectionId)
    if (mimeType === GOOGLE_DOC_MIME) {
      const res = await drive.files.export(
        { fileId, mimeType: 'text/plain' },
        { responseType: 'text' },
      )
      return typeof res.data === 'string' ? res.data : String(res.data ?? '')
    }
    if (mimeType.startsWith('application/vnd.google-apps.')) {
      throw new Error(`Unsupported Google file type: ${mimeType}`)
    }
    const res = await drive.files.get(
      { fileId, alt: 'media' },
      { responseType: 'text' },
    )
    return typeof res.data === 'string' ? res.data : String(res.data ?? '')
  }
  catch (err) {
    throwGoogleWorkerError(err, 'Google Drive request failed')
  }
}
