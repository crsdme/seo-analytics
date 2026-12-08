import type { GoalMetric, GoalProgressItem } from '@seo/shared'

/** Stable display order for page-scoped metrics. */
export const PAGE_GOAL_METRIC_ORDER: GoalMetric[] = [
  'page_clicks',
  'page_position',
  'page_sessions',
]

export function comparePageGoalMetrics(a: string, b: string) {
  const ai = PAGE_GOAL_METRIC_ORDER.indexOf(a as GoalMetric)
  const bi = PAGE_GOAL_METRIC_ORDER.indexOf(b as GoalMetric)
  const ao = ai === -1 ? 99 : ai
  const bo = bi === -1 ? 99 : bi
  if (ao !== bo) return ao - bo
  return a.localeCompare(b)
}

export function formatGoalNumber(value: number, metric?: GoalMetric | string) {
  if (!Number.isFinite(value)) return '—'
  if (metric === 'page_position') {
    return value.toLocaleString(undefined, { maximumFractionDigits: 1, minimumFractionDigits: 0 })
  }
  if (Number.isInteger(value) || Math.abs(value - Math.round(value)) < 1e-6) {
    return Math.round(value).toLocaleString()
  }
  return value.toLocaleString(undefined, { maximumFractionDigits: 1 })
}

export function goalStatusTone(status: GoalProgressItem['status']) {
  switch (status) {
    case 'achieved':
      return 'ok' as const
    case 'at_risk':
    case 'missed':
      return 'warn' as const
    default:
      return 'muted' as const
  }
}
