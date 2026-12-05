export type GaChartMetric = 'sessions' | 'totalUsers' | 'engagedSessions' | 'engagementRate'

export type GaChartMetricsState = Record<GaChartMetric, boolean>

export const GA_CHART_METRICS_KEY = 'seo.ga.chartMetrics'

export const GA_METRIC_KEYS: GaChartMetric[] = [
  'sessions',
  'totalUsers',
  'engagedSessions',
  'engagementRate',
]

/** Card / line colors — aligned with --chart-* tokens. */
export const GA_METRIC_COLORS: Record<GaChartMetric, string> = {
  sessions: 'var(--chart-1)',
  totalUsers: 'var(--chart-4)',
  engagedSessions: 'var(--chart-2)',
  engagementRate: 'var(--chart-3)',
}

export const DEFAULT_GA_CHART_METRICS: GaChartMetricsState = {
  sessions: true,
  totalUsers: true,
  engagedSessions: false,
  engagementRate: false,
}

export function readGaChartMetrics(): GaChartMetricsState {
  try {
    const raw = localStorage.getItem(GA_CHART_METRICS_KEY)
    if (!raw) return { ...DEFAULT_GA_CHART_METRICS }
    const parsed = JSON.parse(raw) as Partial<GaChartMetricsState>
    return {
      sessions: parsed.sessions ?? DEFAULT_GA_CHART_METRICS.sessions,
      totalUsers: parsed.totalUsers ?? DEFAULT_GA_CHART_METRICS.totalUsers,
      engagedSessions: parsed.engagedSessions ?? DEFAULT_GA_CHART_METRICS.engagedSessions,
      engagementRate: parsed.engagementRate ?? DEFAULT_GA_CHART_METRICS.engagementRate,
    }
  }
  catch {
    return { ...DEFAULT_GA_CHART_METRICS }
  }
}

export function writeGaChartMetrics(state: GaChartMetricsState) {
  localStorage.setItem(GA_CHART_METRICS_KEY, JSON.stringify(state))
}

export function toggleGaChartMetric(
  prev: GaChartMetricsState,
  key: GaChartMetric,
): GaChartMetricsState {
  const next = { ...prev, [key]: !prev[key] }
  if (!GA_METRIC_KEYS.some(k => next[k])) next[key] = true
  return next
}
