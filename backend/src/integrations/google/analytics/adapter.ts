import { google } from 'googleapis'
import type { OAuth2Client } from 'google-auth-library'
import { AppError } from '../../../utils/errors.js'
import { ANALYTICS_SCOPE } from '../scopes.js'

export type GaPropertySummary = {
  propertyId: string
  displayName: string
  accountDisplayName: string | null
}

export type GaMetricRow = {
  key: string
  sessions: number
  totalUsers: number
  engagedSessions: number
  engagementRate: number
}

function toPropertyResource(propertyId: string) {
  return propertyId.startsWith('properties/') ? propertyId : `properties/${propertyId}`
}

function parseMetric(values: string[] | null | undefined, index: number) {
  const raw = values?.[index]
  const n = Number(raw ?? 0)
  return Number.isFinite(n) ? n : 0
}

export function createAnalyticsAdapter(client: OAuth2Client, scopes: string[]) {
  if (!scopes.includes(ANALYTICS_SCOPE)) {
    throw new AppError('Reconnect Google with Analytics scope', 400)
  }

  const admin = google.analyticsadmin({ version: 'v1beta', auth: client })
  const data = google.analyticsdata({ version: 'v1beta', auth: client })

  return {
    async listProperties(): Promise<GaPropertySummary[]> {
      const items: GaPropertySummary[] = []
      let pageToken: string | undefined
      for (;;) {
        const res = await admin.accountSummaries.list({
          pageSize: 200,
          pageToken,
        })
        for (const account of res.data.accountSummaries ?? []) {
          for (const prop of account.propertySummaries ?? []) {
            const name = prop.property ?? ''
            const propertyId = name.replace(/^properties\//, '')
            if (!propertyId) continue
            items.push({
              propertyId,
              displayName: prop.displayName || propertyId,
              accountDisplayName: account.displayName ?? null,
            })
          }
        }
        pageToken = res.data.nextPageToken ?? undefined
        if (!pageToken) break
      }
      return items
    },

    async runReport(params: {
      propertyId: string
      startDate: string
      endDate: string
      dimension: 'date' | 'pagePath'
      limit?: number
      offset?: number
    }): Promise<GaMetricRow[]> {
      const res = await data.properties.runReport({
        property: toPropertyResource(params.propertyId),
        requestBody: {
          dateRanges: [{ startDate: params.startDate, endDate: params.endDate }],
          dimensions: [{ name: params.dimension }],
          metrics: [
            { name: 'sessions' },
            { name: 'totalUsers' },
            { name: 'engagedSessions' },
            { name: 'engagementRate' },
          ],
          limit: String(params.limit ?? 25000),
          offset: params.offset ? String(params.offset) : undefined,
          orderBys: params.dimension === 'pagePath'
            ? [{ metric: { metricName: 'sessions' }, desc: true }]
            : [{ dimension: { dimensionName: 'date' } }],
        },
      })

      return (res.data.rows ?? []).map((row) => {
        const rawKey = row.dimensionValues?.[0]?.value ?? ''
        const key = params.dimension === 'date' ? formatGaDate(rawKey) : rawKey
        const values = (row.metricValues ?? []).map(v => v.value ?? '0')
        return {
          key,
          sessions: Math.round(parseMetric(values, 0)),
          totalUsers: Math.round(parseMetric(values, 1)),
          engagedSessions: Math.round(parseMetric(values, 2)),
          engagementRate: parseMetric(values, 3),
        }
      }).filter(r => r.key)
    },
  }
}

/** GA4 date dimension is YYYYMMDD. */
function formatGaDate(raw: string) {
  if (/^\d{8}$/.test(raw)) {
    return `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}`
  }
  return raw
}

export type AnalyticsAdapter = ReturnType<typeof createAnalyticsAdapter>
