import { getAuthedClient, listConnections } from './oauth.js'
import { createAnalyticsAdapter } from './analytics/adapter.js'
import { createDriveAdapter } from './drive/adapter.js'

export { getFileWithAccessToken, getFolderWithAccessToken } from './drive/adapter.js'
import { createGscAdapter } from './gsc/adapter.js'
import { createSheetsAdapter } from './sheets/adapter.js'

export {
  disconnectGoogle,
  getAuthedClient,
  getConnectUrl,
  getConnectionStatus,
  handleOAuthCallback,
  listConnections,
} from './oauth.js'

export async function getGscAdapter(userId: string, connectionId?: string) {
  const { client, scopes } = await getAuthedClient(userId, connectionId)
  return createGscAdapter(client, scopes)
}

export async function getSheetsAdapter(userId: string, connectionId?: string) {
  const { client, scopes } = await getAuthedClient(userId, connectionId)
  return createSheetsAdapter(client, scopes)
}

export async function getAnalyticsAdapter(userId: string, connectionId?: string) {
  const { client, scopes } = await getAuthedClient(userId, connectionId)
  return createAnalyticsAdapter(client, scopes)
}

export async function getDriveAdapter(userId: string, connectionId?: string) {
  const { client, scopes } = await getAuthedClient(userId, connectionId)
  return createDriveAdapter(client, scopes)
}

export async function listAllGscProperties(userId: string) {
  const connections = await listConnections(userId)
  const items: Array<{
    siteUrl: string
    permissionLevel: string | null
    connectionId: string
    connectionEmail: string | null
  }> = []

  for (const conn of connections) {
    if (!conn.hasSearchConsole) continue
    try {
      const adapter = await getGscAdapter(userId, conn.id)
      const props = await adapter.listProperties()
      for (const p of props) {
        items.push({
          siteUrl: p.siteUrl,
          permissionLevel: p.permissionLevel,
          connectionId: conn.id,
          connectionEmail: conn.email,
        })
      }
    }
    catch {
      // skip broken connection
    }
  }

  return items
}

export async function listAllGaProperties(userId: string) {
  const connections = await listConnections(userId)
  const items: Array<{
    propertyId: string
    displayName: string
    accountDisplayName: string | null
    connectionId: string
    connectionEmail: string | null
  }> = []

  for (const conn of connections) {
    if (!conn.hasAnalytics) continue
    try {
      const adapter = await getAnalyticsAdapter(userId, conn.id)
      const props = await adapter.listProperties()
      for (const p of props) {
        items.push({
          propertyId: p.propertyId,
          displayName: p.displayName,
          accountDisplayName: p.accountDisplayName,
          connectionId: conn.id,
          connectionEmail: conn.email,
        })
      }
    }
    catch {
      // skip broken connection
    }
  }

  return items
}
