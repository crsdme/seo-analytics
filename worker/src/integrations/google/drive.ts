import { google } from 'googleapis'
import { DRIVE_SCOPE, getAuthedOAuthClient, throwGoogleWorkerError } from './oauth.js'

export const GOOGLE_DOC_MIME = 'application/vnd.google-apps.document'
export const GOOGLE_SHEET_MIME = 'application/vnd.google-apps.spreadsheet'

export { DRIVE_SCOPE }

const TEXT_TAB_TITLE = 'TEXT'

type DocsStructuralElement = {
  paragraph?: { elements?: Array<{ textRun?: { content?: string | null } | null } | null> | null }
  table?: {
    tableRows?: Array<{
      tableCells?: Array<{ content?: DocsStructuralElement[] | null } | null> | null
    } | null> | null
  }
  tableOfContents?: { content?: DocsStructuralElement[] | null }
}

type DocsTab = {
  tabProperties?: { tabId?: string | null; title?: string | null }
  documentTab?: { body?: { content?: DocsStructuralElement[] | null } }
  childTabs?: DocsTab[]
}

async function getAuthedDrive(connectionId: string) {
  const client = await getAuthedOAuthClient(connectionId, DRIVE_SCOPE)
  return google.drive({ version: 'v3', auth: client })
}

async function getAuthedDocs(connectionId: string) {
  const client = await getAuthedOAuthClient(connectionId, DRIVE_SCOPE)
  return google.docs({ version: 'v1', auth: client })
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

function readStructuralElements(elements: DocsStructuralElement[] | null | undefined): string {
  if (!elements?.length) return ''
  let text = ''
  for (const element of elements) {
    if (element.paragraph?.elements) {
      for (const pe of element.paragraph.elements) {
        const content = pe?.textRun?.content
        if (content) text += content
      }
    }
    else if (element.table?.tableRows) {
      for (const row of element.table.tableRows) {
        for (const cell of row?.tableCells ?? []) {
          text += readStructuralElements(cell?.content)
        }
      }
    }
    else if (element.tableOfContents?.content) {
      text += readStructuralElements(element.tableOfContents.content)
    }
  }
  return text
}

function flattenTabs(tabs: DocsTab[]): Array<{ title: string; content: DocsStructuralElement[] }> {
  const flat: Array<{ title: string; content: DocsStructuralElement[] }> = []
  const walk = (list: DocsTab[]) => {
    for (const tab of list) {
      flat.push({
        title: (tab.tabProperties?.title ?? '').trim(),
        content: tab.documentTab?.body?.content ?? [],
      })
      if (tab.childTabs?.length) walk(tab.childTabs)
    }
  }
  walk(tabs)
  return flat
}

/**
 * Export Google Doc plain text for page reference sync.
 * Prefer the TEXT tab (Text Editor body); fall back to first tab / legacy body.
 * Never mixes BRIEF + TEXT when tabs are present.
 */
export async function exportGoogleDocReferenceText(
  connectionId: string,
  fileId: string,
): Promise<string> {
  try {
    const docs = await getAuthedDocs(connectionId)
    const res = await docs.documents.get({
      documentId: fileId,
      includeTabsContent: true,
    })
    const data = res.data as {
      tabs?: DocsTab[]
      body?: { content?: DocsStructuralElement[] | null }
    }
    const tabs = flattenTabs(data.tabs ?? [])
    if (tabs.length > 0) {
      const textTab = tabs.find(t => t.title === TEXT_TAB_TITLE)
        ?? tabs.find(t => /^text$/i.test(t.title))
        ?? tabs[0]!
      return readStructuralElements(textTab.content)
    }
    return readStructuralElements(data.body?.content)
  }
  catch (err) {
    throwGoogleWorkerError(err, 'Google Docs request failed')
  }
}

/** Docs → TEXT tab (or plain export); other (non-google-apps) files → raw media as text. */
export async function exportText(connectionId: string, fileId: string, mimeType: string): Promise<string> {
  try {
    if (mimeType === GOOGLE_DOC_MIME) {
      return await exportGoogleDocReferenceText(connectionId, fileId)
    }
    const drive = await getAuthedDrive(connectionId)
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
