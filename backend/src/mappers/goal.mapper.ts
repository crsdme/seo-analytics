import type { GoalDTO } from '@seo/shared'
import type { GoalRow } from '../db/schema.js'
import { toIso, toIsoRequired } from '../utils/dates.js'

export function mapGoalToDTO(row: GoalRow): GoalDTO {
  return {
    id: row.id,
    projectId: row.projectId,
    createdBy: row.createdBy,
    kind: row.kind,
    metric: row.metric,
    scopeType: row.scopeType,
    scopeId: row.scopeId,
    targetValue: row.targetValue,
    baselineValue: row.baselineValue,
    periodStart: toIso(row.periodStart),
    periodEnd: toIso(row.periodEnd),
    title: row.title,
    achievedAt: toIso(row.achievedAt),
    createdAt: toIsoRequired(row.createdAt),
    updatedAt: toIsoRequired(row.updatedAt),
  }
}
