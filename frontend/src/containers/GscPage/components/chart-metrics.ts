export type GscChartMetric = 'clicks' | 'impressions' | 'ctr' | 'position'

export type GscChartMetricsState = Record<GscChartMetric, boolean>

export const GSC_CHART_METRICS_KEY = 'seo.gsc.chartMetrics'

export const GSC_METRIC_KEYS: GscChartMetric[] = [
  'clicks',
  'impressions',
  'ctr',
  'position',
]

/** Card / line colors — aligned with --chart-* tokens. */
export const GSC_METRIC_COLORS: Record<GscChartMetric, string> = {
  clicks: 'var(--chart-1)',
  impressions: 'var(--chart-4)',
  ctr: 'var(--chart-2)',
  position: 'var(--chart-3)',
}

export const DEFAULT_GSC_CHART_METRICS: GscChartMetricsState = {
  clicks: true,
  impressions: true,
  ctr: false,
  position: false,
}

export function readGscChartMetrics(): GscChartMetricsState {
  try {
    const raw = localStorage.getItem(GSC_CHART_METRICS_KEY)
    if (!raw) return { ...DEFAULT_GSC_CHART_METRICS }
    const parsed = JSON.parse(raw) as Partial<GscChartMetricsState>
    return {
      clicks: parsed.clicks ?? DEFAULT_GSC_CHART_METRICS.clicks,
      impressions: parsed.impressions ?? DEFAULT_GSC_CHART_METRICS.impressions,
      ctr: parsed.ctr ?? DEFAULT_GSC_CHART_METRICS.ctr,
      position: parsed.position ?? DEFAULT_GSC_CHART_METRICS.position,
    }
  }
  catch {
    return { ...DEFAULT_GSC_CHART_METRICS }
  }
}

export function writeGscChartMetrics(state: GscChartMetricsState) {
  localStorage.setItem(GSC_CHART_METRICS_KEY, JSON.stringify(state))
}

export function toggleGscChartMetric(
  prev: GscChartMetricsState,
  key: GscChartMetric,
): GscChartMetricsState {
  const next = { ...prev, [key]: !prev[key] }
  if (!GSC_METRIC_KEYS.some(k => next[k])) next[key] = true
  return next
}
