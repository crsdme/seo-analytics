import { google } from 'googleapis'
import {
  ANALYTICS_SCOPE,
  getAuthedOAuthClient,
  throwGoogleWorkerError,
} from './oauth.js'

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

function formatGaDate(raw: string) {
  if (/^\d{8}$/.test(raw)) {
    return `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}`
  }
  return raw
}

function parseMetric(values: string[], index: number) {
  const n = Number(values[index] ?? 0)
  return Number.isFinite(n) ? n : 0
}

async function getAuthedAnalyticsData(connectionId: string) {
  const client = await getAuthedOAuthClient(connectionId, ANALYTICS_SCOPE)
  return google.analyticsdata({ version: 'v1beta', auth: client })
}

export async function queryGaReportWithConnection(
  connectionId: string,
  params: {
    propertyId: string
    startDate: string
    endDate: string
    dimension: 'date' | 'pagePath'
    limit?: number
    offset?: number
  },
): Promise<GaMetricRow[]> {
  try {
    const data = await getAuthedAnalyticsData(connectionId)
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
  }
  catch (err) {
    throwGoogleWorkerError(err, 'GA4 report failed')
  }
}
