export const SEARCH_CONSOLE_SCOPE = 'https://www.googleapis.com/auth/webmasters.readonly'
/** Read+write Sheets (needed for template generate / Stage 21 publish). */
export const SHEETS_SCOPE = 'https://www.googleapis.com/auth/spreadsheets'
/** Legacy read-only Sheets scope still accepted for read adapters until reconnect. */
export const SHEETS_READONLY_SCOPE = 'https://www.googleapis.com/auth/spreadsheets.readonly'
export const ANALYTICS_SCOPE = 'https://www.googleapis.com/auth/analytics.readonly'
export const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file'

export const GOOGLE_SCOPES = [
  'openid',
  'email',
  SEARCH_CONSOLE_SCOPE,
  SHEETS_SCOPE,
  ANALYTICS_SCOPE,
  // Least privilege: only files/folders the app creates or the user opens via Picker.
  DRIVE_SCOPE,
] as const

export function hasSheetsReadScope(scopes: string[] | null | undefined): boolean {
  const list = scopes ?? []
  return list.includes(SHEETS_SCOPE) || list.includes(SHEETS_READONLY_SCOPE)
}

export function hasSheetsWriteScope(scopes: string[] | null | undefined): boolean {
  return (scopes ?? []).includes(SHEETS_SCOPE)
}
