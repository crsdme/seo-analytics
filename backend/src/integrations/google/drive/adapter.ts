import { google } from 'googleapis'
import type { OAuth2Client } from 'google-auth-library'
import { AppError } from '../../../utils/errors.js'
import { createOAuthClient } from '../oauth.js'
import { DRIVE_SCOPE } from '../scopes.js'

const FOLDER_MIME = 'application/vnd.google-apps.folder'

function driveErrorMessage(err: unknown): string {
  if (err && typeof err === 'object') {
    const cause = (err as { cause?: { message?: string } }).cause
    if (cause?.message) return cause.message
    const errors = (err as { response?: { data?: { error?: { message?: string } } } }).response?.data?.error
    if (errors?.message) return errors.message
    if (err instanceof Error && err.message) return err.message
  }
  return 'Google Drive request failed'
}

export type DriveFileMeta = {
  id: string
  name: string
  mimeType: string
  webViewLink: string | null
  modifiedTime: string | null
}

function mapFileMeta(
  data: {
    id?: string | null
    name?: string | null
    mimeType?: string | null
    webViewLink?: string | null
    modifiedTime?: string | null
  },
  notFoundMessage = 'Drive file not found',
): DriveFileMeta {
  if (!data.id || !data.name || !data.mimeType) {
    throw new AppError(notFoundMessage, 404)
  }
  return {
    id: data.id,
    name: data.name,
    mimeType: data.mimeType,
    webViewLink: data.webViewLink ?? null,
    modifiedTime: data.modifiedTime ?? null,
  }
}

function mapFolderMeta(data: {
  id?: string | null
  name?: string | null
  mimeType?: string | null
  webViewLink?: string | null
  modifiedTime?: string | null
}): DriveFileMeta {
  const meta = mapFileMeta(data, 'Drive folder not found')
  if (meta.mimeType !== FOLDER_MIME) {
    throw new AppError('Drive id is not a folder', 400)
  }
  return meta
}

async function getMetaWithAccessToken(
  accessToken: string,
  fileId: string,
  map: (data: {
    id?: string | null
    name?: string | null
    mimeType?: string | null
    webViewLink?: string | null
    modifiedTime?: string | null
  }) => DriveFileMeta,
  inaccessibleMessage: string,
): Promise<DriveFileMeta> {
  const client = createOAuthClient()
  client.setCredentials({ access_token: accessToken })
  const drive = google.drive({ version: 'v3', auth: client })
  try {
    const res = await drive.files.get({
      fileId,
      fields: 'id,name,mimeType,webViewLink,modifiedTime',
      supportsAllDrives: true,
    })
    return map(res.data)
  }
  catch (err) {
    if (err instanceof AppError) throw err
    const message = driveErrorMessage(err)
    if (/not found|404|insufficient|forbidden|403/i.test(message)) {
      throw new AppError(inaccessibleMessage, 400)
    }
    throw new AppError(message, 400)
  }
}

/** Read a folder with the exact access token returned from picker-session (drive.file grant). */
export async function getFolderWithAccessToken(
  accessToken: string,
  folderId: string,
): Promise<DriveFileMeta> {
  return getMetaWithAccessToken(
    accessToken,
    folderId,
    mapFolderMeta,
    'Folder is not accessible with drive.file — set GOOGLE_CLOUD_PROJECT_NUMBER to your Cloud project number (IAM → Settings), reconnect Google, then pick again',
  )
}

/** Read any file with the exact access token returned from picker-session (drive.file grant). */
export async function getFileWithAccessToken(
  accessToken: string,
  fileId: string,
): Promise<DriveFileMeta> {
  return getMetaWithAccessToken(
    accessToken,
    fileId,
    data => mapFileMeta(data),
    'File is not accessible with drive.file — set GOOGLE_CLOUD_PROJECT_NUMBER to your Cloud project number (IAM → Settings), reconnect Google, then pick again',
  )
}

export function createDriveAdapter(client: OAuth2Client, scopes: string[]) {
  if (!scopes.includes(DRIVE_SCOPE)) {
    throw new AppError('Reconnect Google with Drive file scope (drive.file)', 400)
  }

  const drive = google.drive({ version: 'v3', auth: client })

  return {
    async getFolder(folderId: string): Promise<DriveFileMeta> {
      try {
        const res = await drive.files.get({
          fileId: folderId,
          fields: 'id,name,mimeType,webViewLink,modifiedTime',
          supportsAllDrives: true,
        })
        return mapFolderMeta(res.data)
      }
      catch (err) {
        if (err instanceof AppError) throw err
        const message = driveErrorMessage(err)
        // drive.file cannot see arbitrary folders — user must create or pick via Google Picker.
        if (/not found|404|insufficient|forbidden|403/i.test(message)) {
          throw new AppError(
            'Folder is not accessible with drive.file — create a project folder or pick one in Google Picker (same Google account)',
            400,
          )
        }
        throw new AppError(message, 400)
      }
    },

    async getFile(fileId: string): Promise<DriveFileMeta> {
      try {
        const res = await drive.files.get({
          fileId,
          fields: 'id,name,mimeType,webViewLink,modifiedTime',
          supportsAllDrives: true,
        })
        return mapFileMeta(res.data)
      }
      catch (err) {
        if (err instanceof AppError) throw err
        const message = driveErrorMessage(err)
        if (/not found|404|insufficient|forbidden|403/i.test(message)) {
          throw new AppError(
            'File is not accessible with drive.file — pick it in Google Picker (same Google account)',
            400,
          )
        }
        throw new AppError(message, 400)
      }
    },

    async createFolder(name: string, parentId?: string): Promise<DriveFileMeta> {
      try {
        const res = await drive.files.create({
          requestBody: {
            name,
            mimeType: FOLDER_MIME,
            parents: parentId ? [parentId] : undefined,
          },
          fields: 'id,name,mimeType,webViewLink,modifiedTime',
          supportsAllDrives: true,
        })
        const data = res.data
        if (!data.id || !data.name || !data.mimeType) {
          throw new AppError('Failed to create Drive folder', 500)
        }
        return {
          id: data.id,
          name: data.name,
          mimeType: data.mimeType,
          webViewLink: data.webViewLink ?? null,
          modifiedTime: data.modifiedTime ?? null,
        }
      }
      catch (err) {
        if (err instanceof AppError) throw err
        throw new AppError(driveErrorMessage(err), 400)
      }
    },

    async listChildren(parentId: string): Promise<DriveFileMeta[]> {
      try {
        const items: DriveFileMeta[] = []
        let pageToken: string | undefined
        do {
          const res = await drive.files.list({
            q: `'${parentId.replace(/'/g, "\\'")}' in parents and trashed = false`,
            fields: 'nextPageToken, files(id,name,mimeType,webViewLink,modifiedTime)',
            pageSize: 100,
            pageToken,
            orderBy: 'folder,name_natural',
            supportsAllDrives: true,
            includeItemsFromAllDrives: true,
          })
          for (const file of res.data.files ?? []) {
            if (!file.id || !file.name || !file.mimeType) continue
            items.push({
              id: file.id,
              name: file.name,
              mimeType: file.mimeType,
              webViewLink: file.webViewLink ?? null,
              modifiedTime: file.modifiedTime ?? null,
            })
          }
          pageToken = res.data.nextPageToken ?? undefined
        } while (pageToken)
        return items
      }
      catch (err) {
        throw new AppError(driveErrorMessage(err), 400)
      }
    },

    /** Create a Google Doc from plain text (converted by Drive). */
    async createGoogleDoc(
      name: string,
      plainText: string,
      parentId?: string,
    ): Promise<DriveFileMeta> {
      try {
        const res = await drive.files.create({
          requestBody: {
            name,
            mimeType: 'application/vnd.google-apps.document',
            parents: parentId ? [parentId] : undefined,
          },
          media: {
            mimeType: 'text/plain',
            body: plainText,
          },
          fields: 'id,name,mimeType,webViewLink,modifiedTime',
          supportsAllDrives: true,
        })
        return mapFileMeta(res.data, 'Failed to create Google Doc')
      }
      catch (err) {
        if (err instanceof AppError) throw err
        throw new AppError(driveErrorMessage(err), 400)
      }
    },

    /** Create an empty Google Spreadsheet in a parent folder. */
    async createSpreadsheet(name: string, parentId?: string): Promise<DriveFileMeta> {
      try {
        const res = await drive.files.create({
          requestBody: {
            name,
            mimeType: 'application/vnd.google-apps.spreadsheet',
            parents: parentId ? [parentId] : undefined,
          },
          fields: 'id,name,mimeType,webViewLink,modifiedTime',
          supportsAllDrives: true,
        })
        return mapFileMeta(res.data, 'Failed to create Spreadsheet')
      }
      catch (err) {
        if (err instanceof AppError) throw err
        throw new AppError(driveErrorMessage(err), 400)
      }
    },

    /** Move a Drive file into `parentId` (drops previous parents). */
    async moveFileToFolder(fileId: string, parentId: string): Promise<DriveFileMeta> {
      try {
        const current = await drive.files.get({
          fileId,
          fields: 'id,name,mimeType,webViewLink,modifiedTime,parents',
          supportsAllDrives: true,
        })
        const previousParents = (current.data.parents ?? []).join(',')
        const res = await drive.files.update({
          fileId,
          addParents: parentId,
          removeParents: previousParents || undefined,
          fields: 'id,name,mimeType,webViewLink,modifiedTime',
          supportsAllDrives: true,
        })
        return mapFileMeta(res.data, 'Failed to move Drive file')
      }
      catch (err) {
        if (err instanceof AppError) throw err
        throw new AppError(driveErrorMessage(err), 400)
      }
    },

    /**
     * Export a Google Workspace file (Docs → text/plain) or download binary/text media.
     * Google Docs use `files.export`; other files use `files.get` alt=media.
     */
    async exportText(fileId: string, mimeType: string): Promise<string> {
      try {
        if (mimeType === 'application/vnd.google-apps.document') {
          const res = await drive.files.export(
            { fileId, mimeType: 'text/plain' },
            { responseType: 'text' },
          )
          return typeof res.data === 'string' ? res.data : String(res.data ?? '')
        }
        if (mimeType.startsWith('application/vnd.google-apps.')) {
          throw new AppError(`Cannot export Drive mime type as text: ${mimeType}`, 400)
        }
        const res = await drive.files.get(
          { fileId, alt: 'media', supportsAllDrives: true },
          { responseType: 'text' },
        )
        return typeof res.data === 'string' ? res.data : String(res.data ?? '')
      }
      catch (err) {
        if (err instanceof AppError) throw err
        throw new AppError(driveErrorMessage(err), 400)
      }
    },

    async ensureChildFolders(
      parentId: string,
      names: readonly string[],
    ): Promise<{ created: DriveFileMeta[]; existing: DriveFileMeta[] }> {
      const children = await this.listChildren(parentId)
      const foldersByName = new Map(
        children
          .filter(c => c.mimeType === FOLDER_MIME)
          .map(c => [c.name, c] as const),
      )
      const created: DriveFileMeta[] = []
      const existing: DriveFileMeta[] = []
      for (const name of names) {
        const found = foldersByName.get(name)
        if (found) {
          existing.push(found)
          continue
        }
        const folder = await this.createFolder(name, parentId)
        created.push(folder)
        foldersByName.set(name, folder)
      }
      return { created, existing }
    },
  }
}

export type DriveAdapter = ReturnType<typeof createDriveAdapter>
