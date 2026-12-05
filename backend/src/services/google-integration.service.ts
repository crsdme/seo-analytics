import { createHmac, timingSafeEqual } from 'node:crypto'
import {
  successResponse,
  type DisconnectGooglePayload,
  type GooglePickerSessionPayload,
} from '@seo/shared'
import { env } from '../config/env.js'
import {
  disconnectGoogle,
  getAuthedClient,
  getConnectUrl,
  getConnectionStatus,
  handleOAuthCallback,
  listAllGaProperties,
  listAllGscProperties,
} from '../integrations/google/index.js'
import { DRIVE_SCOPE } from '../integrations/google/scopes.js'
import { AppError } from '../utils/errors.js'

function signState(userId: string): string {
  const payload = `${userId}.${Date.now()}`
  const sig = createHmac('sha256', env.JWT_ACCESS_SECRET).update(payload).digest('base64url')
  return `${payload}.${sig}`
}

function verifyState(state: string): string {
  const parts = state.split('.')
  if (parts.length !== 3) throw new AppError('Invalid OAuth state', 400)
  const [userId, ts, sig] = parts
  const payload = `${userId}.${ts}`
  const expected = createHmac('sha256', env.JWT_ACCESS_SECRET).update(payload).digest('base64url')
  const a = Buffer.from(sig ?? '')
  const b = Buffer.from(expected)
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    throw new AppError('Invalid OAuth state', 400)
  }
  const age = Date.now() - Number(ts)
  if (!Number.isFinite(age) || age > 15 * 60 * 1000) {
    throw new AppError('OAuth state expired', 400)
  }
  return userId!
}

export async function connect(userId: string) {
  const url = getConnectUrl(signState(userId))
  return successResponse({ url })
}

export async function callback(code: string, state: string) {
  const userId = verifyState(state)
  await handleOAuthCallback(code, userId)
  return `${env.FRONTEND_URL}/integrations?google=connected`
}

export async function status(userId: string) {
  return successResponse(await getConnectionStatus(userId))
}

export async function disconnect(userId: string, payload: DisconnectGooglePayload = {}) {
  await disconnectGoogle(userId, payload.connectionId)
  return successResponse(await getConnectionStatus(userId), 'Disconnected')
}

export async function listProperties(userId: string) {
  const items = await listAllGscProperties(userId)
  return successResponse({ items })
}

export async function listGaProperties(userId: string) {
  const items = await listAllGaProperties(userId)
  return successResponse({ items })
}

export async function getPickerSession(userId: string, payload: GooglePickerSessionPayload = {}) {
  if (!env.GOOGLE_CLIENT_ID) {
    throw new AppError('Google OAuth is not configured', 503)
  }
  if (!env.GOOGLE_API_KEY) {
    throw new AppError(
      'GOOGLE_API_KEY is required for Google Picker — add a restricted browser API key',
      503,
    )
  }

  const { client, scopes, connectionId } = await getAuthedClient(userId, payload.connectionId)
  const hasDrive = scopes.includes(DRIVE_SCOPE)
  if (!hasDrive) {
    throw new AppError('Reconnect Google with Drive file scope (drive.file)', 400)
  }

  const tokenResponse = await client.getAccessToken()
  const accessToken = tokenResponse?.token ?? client.credentials.access_token
  if (!accessToken) {
    throw new AppError('Failed to obtain Google access token for Picker', 500)
  }

  return successResponse({
    clientId: env.GOOGLE_CLIENT_ID,
    apiKey: env.GOOGLE_API_KEY,
    accessToken,
    appId: env.GOOGLE_CLOUD_PROJECT_NUMBER || null,
    connectionId,
    hasDrive,
  })
}
