import type { GaOverviewResponse } from '@seo/shared'
import { RefreshCw } from 'lucide-react'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import { SetupCallout } from '@/components'
import {
  GA_METRIC_COLORS,
  GA_METRIC_KEYS,
  type GaChartMetric,
  type GaChartMetricsState,
} from './chart-metrics'

export function SeriesChart({
  series,
  metrics,
  syncBusy,
  onSync,
}: {
  series: GaOverviewResponse['series']
  metrics: GaChartMetricsState
  syncBusy?: boolean
  onSync?: () => void
}) {
  const { t, i18n } = useTranslation()

  const chartData = useMemo(
    () => series.map(row => ({ ...row, engagementPct: row.engagementRate * 100 })),
    [series],
  )

  const active = useMemo(
    () => GA_METRIC_KEYS.filter(k => metrics[k]),
    [metrics],
  )
  const axisByMetric = useMemo(() => assignAxes(active), [active])
  const leftActive = active.some(k => axisByMetric[k] === 'left')
  const rightActive = active.some(k => axisByMetric[k] === 'right')

  if (series.length === 0) {
    return (
      <SetupCallout
        title={t('page.analytics.emptySeries')}
        description={t('page.analytics.emptySeriesHint')}
        actionLabel={t('page.analytics.sync')}
        onAction={() => onSync?.()}
        actionDisabled={!onSync || syncBusy}
        actionPending={syncBusy}
        icon={<RefreshCw className="size-5" />}
      />
    )
  }

  const labels: Record<GaChartMetric, string> = {
    sessions: t('page.analytics.kpi.sessions'),
    totalUsers: t('page.analytics.kpi.totalUsers'),
    engagedSessions: t('page.analytics.kpi.engagedSessions'),
    engagementRate: t('page.analytics.kpi.engagementRate'),
  }

  return (
    <div className="rounded-lg border border-border/70 bg-background p-3 sm:p-4">
      <div className="h-80 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData} margin={{ top: 12, right: 8, left: 0, bottom: 4 }}>
            <CartesianGrid
              strokeDasharray="4 4"
              vertical={false}
              stroke="var(--border)"
              strokeOpacity={0.95}
            />
            <XAxis
              dataKey="date"
              tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
              tickLine={false}
              axisLine={false}
              tickFormatter={v => formatAxisDate(String(v), i18n.language)}
              minTickGap={28}
            />
            {leftActive && (
              <YAxis
                yAxisId="left"
                tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                tickLine={false}
                axisLine={false}
                width={48}
                tickFormatter={v => formatAxisNumber(Number(v), i18n.language)}
              />
            )}
            {rightActive && (
              <YAxis
                yAxisId="right"
                orientation="right"
                tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                tickLine={false}
                axisLine={false}
                width={48}
                domain={
                  active.includes('engagementRate') && axisByMetric.engagementRate === 'right'
                    ? [0, 100]
                    : ['auto', 'auto']
                }
                tickFormatter={v => formatAxisNumber(Number(v), i18n.language)}
              />
            )}
            <Tooltip
              contentStyle={{
                fontSize: 12,
                borderRadius: 8,
                border: '1px solid var(--border)',
                background: 'var(--popover)',
                color: 'var(--popover-foreground)',
              }}
              labelFormatter={v => String(v)}
              formatter={(value, name) => {
                if (name === labels.engagementRate) {
                  return [`${Number(value).toFixed(1)}%`, name]
                }
                return [
                  new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 0 })
                    .format(Number(value)),
                  name,
                ]
              }}
            />
            {metrics.sessions && (
              <Line
                yAxisId={axisByMetric.sessions}
                type="linear"
                dataKey="sessions"
                name={labels.sessions}
                stroke={GA_METRIC_COLORS.sessions}
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4 }}
              />
            )}
            {metrics.totalUsers && (
              <Line
                yAxisId={axisByMetric.totalUsers}
                type="linear"
                dataKey="totalUsers"
                name={labels.totalUsers}
                stroke={GA_METRIC_COLORS.totalUsers}
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4 }}
              />
            )}
            {metrics.engagedSessions && (
              <Line
                yAxisId={axisByMetric.engagedSessions}
                type="linear"
                dataKey="engagedSessions"
                name={labels.engagedSessions}
                stroke={GA_METRIC_COLORS.engagedSessions}
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4 }}
              />
            )}
            {metrics.engagementRate && (
              <Line
                yAxisId={axisByMetric.engagementRate}
                type="linear"
                dataKey="engagementPct"
                name={labels.engagementRate}
                stroke={GA_METRIC_COLORS.engagementRate}
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4 }}
              />
            )}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

function assignAxes(
  active: GaChartMetric[],
): Record<GaChartMetric, 'left' | 'right'> {
  const preferred: Record<GaChartMetric, 'left' | 'right'> = {
    sessions: 'left',
    totalUsers: 'right',
    engagedSessions: 'left',
    engagementRate: 'right',
  }
  const map = {} as Record<GaChartMetric, 'left' | 'right'>
  if (active.length === 1) {
    map[active[0]] = 'left'
    return map
  }
  for (const key of active) {
    map[key] = preferred[key]
  }
  const sides = new Set(active.map(k => map[k]))
  if (sides.size === 1 && active.length > 1) {
    map[active[1]] = map[active[0]] === 'left' ? 'right' : 'left'
  }
  return map
}

function formatAxisDate(iso: string, locale: string) {
  const d = new Date(`${iso}T00:00:00Z`)
  if (Number.isNaN(d.getTime())) return iso.slice(5)
  return new Intl.DateTimeFormat(locale, { day: '2-digit', month: '2-digit' }).format(d)
}

function formatAxisNumber(n: number, locale: string) {
  return new Intl.NumberFormat(locale, {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(n)
}
