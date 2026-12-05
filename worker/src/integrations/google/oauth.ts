import { UnrecoverableError } from 'bullmq'
import { eq } from 'drizzle-orm'
import { google } from 'googleapis'
import { env } from '../../config/env.js'
import { db, googleConnections } from '../../db/client.js'
import { decryptSecret, encryptSecret } from './crypto.js'

export const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file'
export const SHEETS_SCOPE = 'https://www.googleapis.com/auth/spreadsheets'
export const SHEETS_READONLY_SCOPE = 'https://www.googleapis.com/auth/spreadsheets.readonly'
export const SEARCH_CONSOLE_SCOPE = 'https://www.googleapis.com/auth/webmasters.readonly'
export const ANALYTICS_SCOPE = 'https://www.googleapis.com/auth/analytics.readonly'

/** Stable message for dead/revoked Google refresh tokens (also shown in FE toast). */
export const GOOGLE_AUTH_EXPIRED_MESSAGE =
  'Google auth expired — reconnect in Integrations'

export function hasSheetsReadScope(scopes: string[] | null | undefined): boolean {
  const list = scopes ?? []
  return list.includes(SHEETS_SCOPE) || list.includes(SHEETS_READONLY_SCOPE)
}

export function googleErrorMessage(err: unknown, fallback = 'Google request failed'): string {
  if (err && typeof err === 'object') {
    const data = (err as { response?: { data?: { error?: { message?: string } | string } } }).response?.data?.error
    if (data && typeof data === 'object' && data.message) return data.message
    if (typeof data === 'string' && data) return data
    if (err instanceof Error && err.message) return err.message
  }
  return fallback
}

function scopeMissingMessage(requiredScope: string): string {
  if (requiredScope === DRIVE_SCOPE) return 'Drive scope missing'
  if (requiredScope === SEARCH_CONSOLE_SCOPE) return 'Search Console scope missing'
  if (requiredScope === ANALYTICS_SCOPE) return 'Analytics scope missing'
  return 'Sheets scope missing'
}

export function isGoogleAuthFailure(err: unknown): boolean {
  if (err instanceof UnrecoverableError) {
    const msg = err.message.toLowerCase()
    return msg.includes('google auth expired') || msg.includes('scope missing')
      || msg.includes('not connected')
  }
  const msg = googleErrorMessage(err).toLowerCase()
  return msg.includes('invalid_grant')
    || msg.includes('invalid_client')
    || msg.includes('unauthorized_client')
    || msg.includes('google account is not connected')
    || msg.includes('scope missing')
}

/** Map Google OAuth/API failures that retries cannot fix into BullMQ UnrecoverableError. */
export function throwGoogleWorkerError(err: unknown, fallback = 'Google request failed'): never {
  if (err instanceof UnrecoverableError) throw err
  if (isGoogleAuthFailure(err)) {
    throw new UnrecoverableError(GOOGLE_AUTH_EXPIRED_MESSAGE)
  }
  throw new Error(googleErrorMessage(err, fallback))
}

/** Build an OAuth2 client for a stored connection; requires `requiredScope` on the connection. */
export async function getAuthedOAuthClient(connectionId: string, requiredScope: string) {
  const rows = await db
    .select()
    .from(googleConnections)
    .where(eq(googleConnections.id, connectionId))
    .limit(1)
  const row = rows[0]
  if (!row) {
    throw new UnrecoverableError(GOOGLE_AUTH_EXPIRED_MESSAGE)
  }
  const scopes = row.scopes ?? []
  const ok = requiredScope === SHEETS_SCOPE || requiredScope === SHEETS_READONLY_SCOPE
    ? hasSheetsReadScope(scopes)
    : scopes.includes(requiredScope)
  if (!ok) {
    throw new UnrecoverableError(
      `${scopeMissingMessage(requiredScope)} — reconnect in Integrations`,
    )
  }

  const client = new google.auth.OAuth2(
    env.GOOGLE_CLIENT_ID,
    env.GOOGLE_CLIENT_SECRET,
    env.GOOGLE_REDIRECT_URI,
  )
  client.setCredentials({
    access_token: decryptSecret(row.accessTokenEnc),
    refresh_token: decryptSecret(row.refreshTokenEnc),
    expiry_date: row.expiryDate?.getTime(),
  })

  client.on('tokens', async (tokens) => {
    const patch: Record<string, unknown> = { updatedAt: new Date() }
    if (tokens.access_token) patch.accessTokenEnc = encryptSecret(tokens.access_token)
    if (tokens.refresh_token) patch.refreshTokenEnc = encryptSecret(tokens.refresh_token)
    if (tokens.expiry_date) patch.expiryDate = new Date(tokens.expiry_date)
    await db.update(googleConnections).set(patch).where(eq(googleConnections.id, connectionId))
  })

  return client
}
