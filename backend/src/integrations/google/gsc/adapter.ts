import type { GscIndexStatus } from '@seo/shared'
import { google } from 'googleapis'
import type { OAuth2Client } from 'google-auth-library'
import { AppError } from '../../../utils/errors.js'
import { SEARCH_CONSOLE_SCOPE } from '../scopes.js'

export type GscInspectResult = {
  verdict: GscIndexStatus
  coverageState: string | null
  crawledAs: string | null
  indexingState: string | null
  pageFetchState: string | null
  raw: unknown
}

export type GscSearchAnalyticsRow = {
  key: string
  clicks: number
  impressions: number
  ctr: number
  position: number
}

export function createGscAdapter(client: OAuth2Client, scopes: string[]) {
  if (!scopes.includes(SEARCH_CONSOLE_SCOPE)) {
    throw new AppError('Reconnect Google with Search Console scope', 400)
  }

  const searchconsole = google.searchconsole({ version: 'v1', auth: client })

  return {
    async listProperties() {
      const res = await searchconsole.sites.list()
      return (res.data.siteEntry ?? []).map(site => ({
        siteUrl: site.siteUrl ?? '',
        permissionLevel: site.permissionLevel ?? null,
      })).filter(s => s.siteUrl)
    },

    async inspectUrl(inspectionUrl: string, siteUrl: string): Promise<GscInspectResult> {
      const res = await searchconsole.urlInspection.index.inspect({
        requestBody: {
          inspectionUrl,
          siteUrl,
        },
      })
      const result = res.data.inspectionResult
      const indexStatus = result?.indexStatusResult
      const coverage = indexStatus?.coverageState ?? null
      const verdict = mapCoverageToVerdict(coverage, indexStatus?.verdict)
      return {
        verdict,
        coverageState: coverage,
        crawledAs: indexStatus?.crawledAs ?? null,
        indexingState: indexStatus?.indexingState ?? null,
        pageFetchState: indexStatus?.pageFetchState ?? null,
        raw: result ?? null,
      }
    },

    async querySearchAnalytics(params: {
      siteUrl: string
      startDate: string
      endDate: string
      dimensions: Array<'page' | 'date'>
      startRow?: number
      rowLimit?: number
    }): Promise<GscSearchAnalyticsRow[]> {
      const res = await searchconsole.searchanalytics.query({
        siteUrl: params.siteUrl,
        requestBody: {
          startDate: params.startDate,
          endDate: params.endDate,
          dimensions: params.dimensions,
          startRow: params.startRow ?? 0,
          rowLimit: params.rowLimit ?? 25000,
        },
      })
      return (res.data.rows ?? []).map(row => ({
        key: row.keys?.[0] ?? '',
        clicks: row.clicks ?? 0,
        impressions: row.impressions ?? 0,
        ctr: row.ctr ?? 0,
        position: row.position ?? 0,
      })).filter(r => r.key)
    },
  }
}

function mapCoverageToVerdict(
  coverage: string | null | undefined,
  verdict: string | null | undefined,
): GscIndexStatus {
  const c = (coverage ?? '').toLowerCase()
  const v = (verdict ?? '').toLowerCase()
  if (c.includes('submitted and indexed') || c === 'indexed' || v === 'pass') return 'indexed'
  if (c.includes('excluded') || v === 'neutral') return 'excluded'
  if (c.includes('not indexed') || c.includes('discovered') || c.includes('crawled') || v === 'fail') {
    return 'not_indexed'
  }
  if (!coverage && !verdict) return 'unknown'
  return 'not_indexed'
}

export type GscAdapter = ReturnType<typeof createGscAdapter>
