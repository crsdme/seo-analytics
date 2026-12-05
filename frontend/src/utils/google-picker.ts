import type { GooglePickerSessionResponse } from '@seo/shared'

const FOLDER_MIME = 'application/vnd.google-apps.folder'
const GAPI_SCRIPT = 'https://apis.google.com/js/api.js'

type PickerDoc = {
  id?: string
  name?: string
  mimeType?: string
  url?: string
}

type PickerData = {
  action: string
  docs?: PickerDoc[]
}

type PickerBuilder = {
  addView: (view: DocsView) => PickerBuilder
  setOAuthToken: (token: string) => PickerBuilder
  setDeveloperKey: (key: string) => PickerBuilder
  setAppId: (appId: string) => PickerBuilder
  setCallback: (cb: (data: PickerData) => void) => PickerBuilder
  setOrigin: (origin: string) => PickerBuilder
  setTitle: (title: string) => PickerBuilder
  setSelectableMimeTypes: (mime: string) => PickerBuilder
  build: () => { setVisible: (visible: boolean) => void }
}

type DocsView = {
  setIncludeFolders: (v: boolean) => DocsView
  setSelectFolderEnabled: (v: boolean) => DocsView
  setMimeTypes: (mime: string) => DocsView
  setParent: (parentId: string) => DocsView
  setMode: (mode: string) => DocsView
}

type GooglePickerApi = {
  PickerBuilder: new () => PickerBuilder
  DocsView: new (viewId?: string) => DocsView
  ViewId: { FOLDERS: string; DOCS: string }
  DocsViewMode: { GRID: string; LIST: string }
  Action: { PICKED: string; CANCEL: string }
}

declare global {
  interface Window {
    gapi?: {
      load: (name: string, cb: () => void) => void
    }
    google?: {
      picker: GooglePickerApi
    }
  }
}

let gapiLoader: Promise<void> | null = null

function loadGapi(): Promise<void> {
  if (window.gapi) return Promise.resolve()
  if (gapiLoader) return gapiLoader

  gapiLoader = new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${GAPI_SCRIPT}"]`)
    if (existing) {
      existing.addEventListener('load', () => resolve())
      existing.addEventListener('error', () => reject(new Error('Failed to load Google API script')))
      return
    }
    const script = document.createElement('script')
    script.src = GAPI_SCRIPT
    script.async = true
    script.onload = () => resolve()
    script.onerror = () => reject(new Error('Failed to load Google API script'))
    document.head.appendChild(script)
  })

  return gapiLoader
}

function loadPicker(): Promise<GooglePickerApi> {
  return loadGapi().then(
    () =>
      new Promise((resolve, reject) => {
        if (!window.gapi) {
          reject(new Error('Google API not available'))
          return
        }
        window.gapi.load('picker', () => {
          if (!window.google?.picker) {
            reject(new Error('Google Picker not available'))
            return
          }
          resolve(window.google.picker)
        })
      }),
  )
}

export type PickedDriveFolder = {
  id: string
  name: string
  url?: string
}

export type PickedDriveFile = {
  id: string
  name: string
  mimeType?: string
  url?: string
}

function requirePickerAppId(session: GooglePickerSessionResponse): string {
  const appId = session.appId
  if (!appId) {
    throw new Error(
      'GOOGLE_CLOUD_PROJECT_NUMBER is required for drive.file Picker — set your Cloud project number in .env',
    )
  }
  return appId
}

/**
 * Open Google Picker in folder-select mode.
 * With drive.file, picking a folder grants the app access to that folder.
 */
export async function pickDriveFolder(
  session: GooglePickerSessionResponse,
  title = 'Select Drive folder',
): Promise<PickedDriveFolder | null> {
  const appId = requirePickerAppId(session)
  const pickerApi = await loadPicker()

  return new Promise((resolve, reject) => {
    try {
      // Folder picker: enable selecting folders (not only files inside them).
      const view = new pickerApi.DocsView(pickerApi.ViewId.FOLDERS)
        .setIncludeFolders(true)
        .setSelectFolderEnabled(true)

      const builder = new pickerApi.PickerBuilder()
        .addView(view)
        .setOAuthToken(session.accessToken)
        .setDeveloperKey(session.apiKey)
        .setAppId(appId)
        .setOrigin(window.location.origin)
        .setTitle(title)
        .setCallback((data: PickerData) => {
          if (data.action === pickerApi.Action.CANCEL) {
            resolve(null)
            return
          }
          if (data.action !== pickerApi.Action.PICKED) return
          const doc = data.docs?.[0]
          if (!doc?.id) {
            resolve(null)
            return
          }
          // Prefer folders; if user somehow picked a file, still return id (backend validates mime).
          if (doc.mimeType && doc.mimeType !== FOLDER_MIME) {
            reject(new Error('Please select a folder, not a file'))
            return
          }
          resolve({
            id: doc.id,
            name: doc.name ?? doc.id,
            url: doc.url,
          })
        })

      builder.build().setVisible(true)
    }
    catch (err) {
      reject(err instanceof Error ? err : new Error('Failed to open Google Picker'))
    }
  })
}

/**
 * Open Google Picker for a Drive file (Docs/Sheets/etc.).
 * With drive.file, picking grants the app access to that file.
 *
 * Important: Select stays disabled while a folder is highlighted — click a file first.
 */
export async function pickDriveFile(
  session: GooglePickerSessionResponse,
  options?: {
    title?: string
    /** Start browsing inside this Drive folder (project root / current folder). */
    parentFolderId?: string
  },
): Promise<PickedDriveFile | null> {
  const appId = requirePickerAppId(session)
  const pickerApi = await loadPicker()
  const title = options?.title ?? 'Select Drive file'

  return new Promise((resolve, reject) => {
    try {
      // Don't filter view mime types — that often leaves Select disabled when a folder
      // is highlighted, and hides valid files. Folders stay navigable but not selectable.
      let view = new pickerApi.DocsView(pickerApi.ViewId.DOCS)
        .setIncludeFolders(true)
        .setSelectFolderEnabled(false)

      if (pickerApi.DocsViewMode?.LIST) {
        view = view.setMode(pickerApi.DocsViewMode.LIST)
      }
      if (options?.parentFolderId) {
        view = view.setParent(options.parentFolderId)
      }

      const builder = new pickerApi.PickerBuilder()
        .addView(view)
        .setOAuthToken(session.accessToken)
        .setDeveloperKey(session.apiKey)
        .setAppId(appId)
        .setOrigin(window.location.origin)
        .setTitle(title)
        .setCallback((data: PickerData) => {
          if (data.action === pickerApi.Action.CANCEL) {
            resolve(null)
            return
          }
          if (data.action !== pickerApi.Action.PICKED) return
          const doc = data.docs?.[0]
          if (!doc?.id) {
            resolve(null)
            return
          }
          if (doc.mimeType === FOLDER_MIME) {
            reject(new Error('Please select a file, not a folder'))
            return
          }
          resolve({
            id: doc.id,
            name: doc.name ?? doc.id,
            mimeType: doc.mimeType,
            url: doc.url,
          })
        })

      builder.build().setVisible(true)
    }
    catch (err) {
      reject(err instanceof Error ? err : new Error('Failed to open Google Picker'))
    }
  })
}
