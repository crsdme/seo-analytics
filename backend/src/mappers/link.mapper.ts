import type {
  LinkCheckDTO,
  LinkCheckResult,
  LinkDTO,
  LinkSerpInspectionDTO,
  RedirectHop,
  SerpIndexStatus,
} from '@seo/shared'
import type { LinkCheckRow, LinkRow, LinkSerpInspectionRow } from '../db/schema.js'
import { toIso, toIsoRequired } from '../utils/dates.js'

function asRedirectChain(value: unknown): RedirectHop[] | null {
  if (!Array.isArray(value)) return null
  return value as RedirectHop[]
}

function asCheckResult(result: string): LinkCheckResult {
  if (result === 'checking') return 'unknown'
  return result as LinkCheckResult
}

function asSerpStatus(value: unknown): SerpIndexStatus | null {
  if (
    value === 'checking'
    || value === 'found'
    || value === 'not_found'
    || value === 'error'
    || value === 'blocked'
  ) {
    return value
  }
  return null
}

export function mapLinkToDTO(
  row: LinkRow & {
    categoryName?: string | null
    categoryColor?: string | null
    projectName?: string | null
    projectDomain?: string | null
  },
): LinkDTO {
  return {
    id: row.id,
    projectId: row.projectId,
    projectName: row.projectName ?? null,
    projectDomain: row.projectDomain ?? null,
    categoryId: row.categoryId,
    categoryName: row.categoryName ?? null,
    categoryColor: row.categoryColor ?? null,
    sourceUrl: row.sourceUrl,
    targetUrl: row.targetUrl,
    expectedAnchor: row.expectedAnchor,
    checkInterval: row.checkInterval,
    status: row.status,
    lastCheckedAt: toIso(row.lastCheckedAt),
    nextCheckAt: toIso(row.nextCheckAt),
    isActive: row.isActive,
    foundRel: row.foundRel ?? null,
    isDofollow: row.isDofollow ?? null,
    metaRobots: row.metaRobots ?? null,
    xRobotsTag: row.xRobotsTag ?? null,
    isIndexable: row.isIndexable ?? null,
    redirectChain: asRedirectChain(row.redirectChain),
    serpIndexStatus: asSerpStatus(row.serpIndexStatus),
    serpIndexCheckedAt: toIso(row.serpIndexCheckedAt),
    gscClicks: row.gscClicks ?? null,
    gscImpressions: row.gscImpressions ?? null,
    gscCtr: row.gscCtr ?? null,
    gscPosition: row.gscPosition ?? null,
    gscPerfSyncedAt: toIso(row.gscPerfSyncedAt),
    createdAt: toIsoRequired(row.createdAt),
    updatedAt: toIsoRequired(row.updatedAt),
  }
}

export function mapLinkCheckToDTO(row: LinkCheckRow): LinkCheckDTO {
  return {
    id: row.id,
    linkId: row.linkId,
    checkedAt: toIsoRequired(row.checkedAt),
    result: asCheckResult(row.result),
    httpStatus: row.httpStatus,
    foundHref: row.foundHref,
    foundAnchor: row.foundAnchor,
    errorMessage: row.errorMessage,
    durationMs: row.durationMs,
    foundRel: row.foundRel ?? null,
    isDofollow: row.isDofollow ?? null,
    metaRobots: row.metaRobots ?? null,
    xRobotsTag: row.xRobotsTag ?? null,
    isIndexable: row.isIndexable ?? null,
    redirectChain: asRedirectChain(row.redirectChain),
  }
}

export function mapSerpInspectionToDTO(row: LinkSerpInspectionRow): LinkSerpInspectionDTO {
  const verdict
    = row.verdict === 'found'
      || row.verdict === 'not_found'
      || row.verdict === 'error'
      || row.verdict === 'blocked'
      ? row.verdict
      : 'error'
  return {
    id: row.id,
    linkId: row.linkId,
    inspectedAt: toIsoRequired(row.inspectedAt),
    verdict,
    httpStatus: row.httpStatus ?? null,
    errorMessage: row.errorMessage ?? null,
    durationMs: row.durationMs ?? null,
    provider: row.provider ?? null,
  }
}
