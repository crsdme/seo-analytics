import { and, desc, eq } from 'drizzle-orm'
import { google } from 'googleapis'
import { env } from '../../config/env.js'
import { db } from '../../db/client.js'
import { googleConnections } from '../../db/schema.js'
import { AppError } from '../../utils/errors.js'
import { decryptSecret, encryptSecret } from './crypto.js'
import {
  ANALYTICS_SCOPE,
  DRIVE_SCOPE,
  GOOGLE_SCOPES,
  SEARCH_CONSOLE_SCOPE,
  hasSheetsReadScope,
  hasSheetsWriteScope,
} from './scopes.js'

export function createOAuthClient(redirectUri = env.GOOGLE_REDIRECT_URI) {
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
    throw new AppError('Google OAuth is not configured', 503)
  }
  return new google.auth.OAuth2(
    env.GOOGLE_CLIENT_ID,
    env.GOOGLE_CLIENT_SECRET,
    redirectUri,
  )
}

export function getConnectUrl(state: string): string {
  const client = createOAuthClient()
  return client.generateAuthUrl({
    access_type: 'offline',
    prompt: 'consent select_account',
    scope: [...GOOGLE_SCOPES],
    state,
  })
}

function mapConnectionRow(row: typeof googleConnections.$inferSelect) {
  return {
    id: row.id,
    email: row.email,
    scopes: row.scopes ?? [],
    hasSearchConsole: (row.scopes ?? []).includes(SEARCH_CONSOLE_SCOPE),
    hasSheets: hasSheetsReadScope(row.scopes),
    hasSheetsWrite: hasSheetsWriteScope(row.scopes),
    hasAnalytics: (row.scopes ?? []).includes(ANALYTICS_SCOPE),
    hasDrive: (row.scopes ?? []).includes(DRIVE_SCOPE),
    updatedAt: row.updatedAt.toISOString(),
  }
}

export async function handleOAuthCallback(code: string, userId: string) {
  const client = createOAuthClient()
  const { tokens } = await client.getToken(code)
  if (!tokens.access_token || !tokens.refresh_token) {
    throw new AppError('Google did not return refresh token; revoke access and retry', 400)
  }

  client.setCredentials(tokens)
  const oauth2 = google.oauth2({ version: 'v2', auth: client })
  const me = await oauth2.userinfo.get()
  const email = me.data.email ?? null
  if (!email) throw new AppError('Google account email is required', 400)

  const scopes = (tokens.scope ?? GOOGLE_SCOPES.join(' ')).split(/\s+/).filter(Boolean)
  const values = {
    userId,
    email,
    accessTokenEnc: encryptSecret(tokens.access_token),
    refreshTokenEnc: encryptSecret(tokens.refresh_token),
    scopes,
    expiryDate: tokens.expiry_date ? new Date(tokens.expiry_date) : null,
    updatedAt: new Date(),
  }

  const existing = await db
    .select()
    .from(googleConnections)
    .where(and(eq(googleConnections.userId, userId), eq(googleConnections.email, email)))
    .limit(1)

  if (existing[0]) {
    await db
      .update(googleConnections)
      .set(values)
      .where(eq(googleConnections.id, existing[0].id))
  }
  else {
    await db.insert(googleConnections).values(values)
  }
}

export async function listConnections(userId: string) {
  const rows = await db
    .select()
    .from(googleConnections)
    .where(eq(googleConnections.userId, userId))
  return rows.map(mapConnectionRow)
}

export async function getConnectionStatus(userId: string) {
  const connections = await listConnections(userId)
  const primary = connections[0]
  if (!primary) {
    return {
      connected: false,
      email: null,
      scopes: [] as string[],
      hasSearchConsole: false,
      hasSheets: false,
      hasSheetsWrite: false,
      hasAnalytics: false,
      hasDrive: false,
      updatedAt: null as string | null,
      connections,
    }
  }
  return {
    connected: true,
    email: primary.email,
    scopes: primary.scopes,
    hasSearchConsole: connections.some(c => c.hasSearchConsole),
    hasSheets: connections.some(c => c.hasSheets),
    hasSheetsWrite: connections.some(c => c.hasSheetsWrite),
    hasAnalytics: connections.some(c => c.hasAnalytics),
    hasDrive: connections.some(c => c.hasDrive),
    updatedAt: primary.updatedAt,
    connections,
  }
}

export async function disconnectGoogle(userId: string, connectionId?: string) {
  if (connectionId) {
    const rows = await db
      .select()
      .from(googleConnections)
      .where(and(eq(googleConnections.id, connectionId), eq(googleConnections.userId, userId)))
      .limit(1)
    if (!rows[0]) throw new AppError('Google connection not found', 404)
    await db.delete(googleConnections).where(eq(googleConnections.id, connectionId))
    return
  }
  await db.delete(googleConnections).where(eq(googleConnections.userId, userId))
}

export async function getAuthedClient(userId: string, connectionId?: string) {
  const rows = connectionId
    ? await db
      .select()
      .from(googleConnections)
      .where(and(eq(googleConnections.id, connectionId), eq(googleConnections.userId, userId)))
      .limit(1)
    : await db
      .select()
      .from(googleConnections)
      .where(eq(googleConnections.userId, userId))
      .orderBy(desc(googleConnections.updatedAt))
      .limit(1)

  const row = rows[0]
  if (!row) throw new AppError('Google account is not connected', 400)

  const client = createOAuthClient()
  client.setCredentials({
    access_token: decryptSecret(row.accessTokenEnc),
    refresh_token: decryptSecret(row.refreshTokenEnc),
    expiry_date: row.expiryDate?.getTime(),
  })

  client.on('tokens', async (tokens) => {
    const patch: Partial<typeof googleConnections.$inferInsert> = {
      updatedAt: new Date(),
    }
    if (tokens.access_token) patch.accessTokenEnc = encryptSecret(tokens.access_token)
    if (tokens.refresh_token) patch.refreshTokenEnc = encryptSecret(tokens.refresh_token)
    if (tokens.expiry_date) patch.expiryDate = new Date(tokens.expiry_date)
    // Do not overwrite scopes on refresh — Google often omits/shrinks the scope string,
    // which would falsely clear hasDrive / hasAnalytics flags.
    await db.update(googleConnections).set(patch).where(eq(googleConnections.id, row.id))
  })

  return { client, scopes: row.scopes ?? [], email: row.email, connectionId: row.id }
}

export async function getAuthedClientById(connectionId: string) {
  const rows = await db
    .select()
    .from(googleConnections)
    .where(eq(googleConnections.id, connectionId))
    .limit(1)
  const row = rows[0]
  if (!row) throw new AppError('Google account is not connected', 400)

  const client = createOAuthClient()
  client.setCredentials({
    access_token: decryptSecret(row.accessTokenEnc),
    refresh_token: decryptSecret(row.refreshTokenEnc),
    expiry_date: row.expiryDate?.getTime(),
  })

  client.on('tokens', async (tokens) => {
    const patch: Partial<typeof googleConnections.$inferInsert> = {
      updatedAt: new Date(),
    }
    if (tokens.access_token) patch.accessTokenEnc = encryptSecret(tokens.access_token)
    if (tokens.refresh_token) patch.refreshTokenEnc = encryptSecret(tokens.refresh_token)
    if (tokens.expiry_date) patch.expiryDate = new Date(tokens.expiry_date)
    await db.update(googleConnections).set(patch).where(eq(googleConnections.id, row.id))
  })

  return { client, scopes: row.scopes ?? [], email: row.email, connectionId: row.id, userId: row.userId }
}
