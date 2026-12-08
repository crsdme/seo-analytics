import type { ReportDTO, ReportSnapshot } from '@seo/shared'
import type { ReportRow } from '../db/schema.js'
import { toIso, toIsoRequired } from '../utils/dates.js'

export function mapReportToDTO(row: ReportRow): ReportDTO {
  return {
    id: row.id,
    projectId: row.projectId,
    createdBy: row.createdBy,
    period: row.period,
    periodStart: row.periodStart,
    periodEnd: row.periodEnd,
    status: row.status,
    title: row.title,
    syncError: row.syncError,
    snapshot: (row.snapshot as ReportSnapshot | null) ?? null,
    driveFileId: row.driveFileId,
    driveUrl: row.driveUrl,
    readyAt: toIso(row.readyAt),
    createdAt: toIsoRequired(row.createdAt),
    updatedAt: toIsoRequired(row.updatedAt),
  }
}
