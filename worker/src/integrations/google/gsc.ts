import type { GscIndexStatus } from '@seo/shared'
import { google } from 'googleapis'
import {
  SEARCH_CONSOLE_SCOPE,
  getAuthedOAuthClient,
  googleErrorMessage,
  throwGoogleWorkerError,
} from './oauth.js'

export type GscInspectResult = {
  verdict: GscIndexStatus
  coverageState: string | null
  crawledAs: string | null
  indexingState: string | null
  pageFetchState: string | null
  raw: unknown
  errorMessage?: string
}

export type GscSearchAnalyticsRow = {
  key: string
  clicks: number
  impressions: number
  ctr: number
  position: number
}

async function getAuthedSearchConsole(connectionId: string) {
  const client = await getAuthedOAuthClient(connectionId, SEARCH_CONSOLE_SCOPE)
  return google.searchconsole({ version: 'v1', auth: client })
}

export async function inspectWithConnection(
  connectionId: string,
  inspectionUrl: string,
  siteUrl: string,
): Promise<GscInspectResult> {
  try {
    const searchconsole = await getAuthedSearchConsole(connectionId)
    const res = await searchconsole.urlInspection.index.inspect({
      requestBody: { inspectionUrl, siteUrl },
    })
    const result = res.data.inspectionResult
    const indexStatus = result?.indexStatusResult
    const coverage = indexStatus?.coverageState ?? null
    return {
      verdict: mapCoverageToVerdict(coverage, indexStatus?.verdict),
      coverageState: coverage,
      crawledAs: indexStatus?.crawledAs ?? null,
      indexingState: indexStatus?.indexingState ?? null,
      pageFetchState: indexStatus?.pageFetchState ?? null,
      raw: result ?? null,
    }
  }
  catch (err) {
    return {
      verdict: 'error',
      coverageState: null,
      crawledAs: null,
      indexingState: null,
      pageFetchState: null,
      raw: null,
      errorMessage: googleErrorMessage(err, 'GSC inspect failed'),
    }
  }
}

export async function querySearchAnalyticsWithConnection(
  connectionId: string,
  params: {
    siteUrl: string
    startDate: string
    endDate: string
    dimensions: Array<'page' | 'date'>
    startRow?: number
    rowLimit?: number
  },
): Promise<GscSearchAnalyticsRow[]> {
  try {
    const searchconsole = await getAuthedSearchConsole(connectionId)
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
  }
  catch (err) {
    throwGoogleWorkerError(err, 'GSC Search Analytics failed')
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
