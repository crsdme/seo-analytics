import type { GscOverviewResponse } from '@seo/shared'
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
  GSC_METRIC_COLORS,
  GSC_METRIC_KEYS,
  type GscChartMetric,
  type GscChartMetricsState,
} from './chart-metrics'

export function SeriesChart({
  series,
  metrics,
  syncBusy,
  onSync,
}: {
  series: GscOverviewResponse['series']
  metrics: GscChartMetricsState
  syncBusy?: boolean
  onSync?: () => void
}) {
  const { t, i18n } = useTranslation()

  const chartData = useMemo(
    () => series.map(row => ({ ...row, ctrPct: row.ctr * 100 })),
    [series],
  )

  const active = useMemo(
    () => GSC_METRIC_KEYS.filter(k => metrics[k]),
    [metrics],
  )
  const axisByMetric = useMemo(() => assignAxes(active), [active])
  const leftActive = active.some(k => axisByMetric[k] === 'left')
  const rightActive = active.some(k => axisByMetric[k] === 'right')
  const rightReversed = active.some(
    k => axisByMetric[k] === 'right' && k === 'position',
  )

  if (series.length === 0) {
    return (
      <SetupCallout
        title={t('page.gsc.emptySeries')}
        description={t('page.gsc.emptySeriesHint')}
        actionLabel={t('page.gsc.sync')}
        onAction={() => onSync?.()}
        actionDisabled={!onSync || syncBusy}
        actionPending={syncBusy}
        icon={<RefreshCw className="size-5" />}
      />
    )
  }

  const labels: Record<GscChartMetric, string> = {
    clicks: t('page.gsc.kpi.clicks'),
    impressions: t('page.gsc.kpi.impressions'),
    ctr: t('page.gsc.kpi.ctr'),
    position: t('page.gsc.kpi.position'),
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
                reversed={rightReversed}
                domain={['auto', 'auto']}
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
                if (name === labels.ctr) {
                  return [`${Number(value).toFixed(2)}%`, name]
                }
                if (name === labels.position) {
                  return [Number(value).toFixed(1), name]
                }
                return [
                  new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 0 })
                    .format(Number(value)),
                  name,
                ]
              }}
            />
            {metrics.clicks && (
              <Line
                yAxisId={axisByMetric.clicks}
                type="linear"
                dataKey="clicks"
                name={labels.clicks}
                stroke={GSC_METRIC_COLORS.clicks}
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4 }}
              />
            )}
            {metrics.impressions && (
              <Line
                yAxisId={axisByMetric.impressions}
                type="linear"
                dataKey="impressions"
                name={labels.impressions}
                stroke={GSC_METRIC_COLORS.impressions}
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4 }}
              />
            )}
            {metrics.ctr && (
              <Line
                yAxisId={axisByMetric.ctr}
                type="linear"
                dataKey="ctrPct"
                name={labels.ctr}
                stroke={GSC_METRIC_COLORS.ctr}
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4 }}
              />
            )}
            {metrics.position && (
              <Line
                yAxisId={axisByMetric.position}
                type="linear"
                dataKey="position"
                name={labels.position}
                stroke={GSC_METRIC_COLORS.position}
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

/** Prefer dedicated dual axis: volume left / secondary right (GSC-like). */
function assignAxes(
  active: GscChartMetric[],
): Record<GscChartMetric, 'left' | 'right'> {
  const preferred: Record<GscChartMetric, 'left' | 'right'> = {
    clicks: 'left',
    impressions: 'right',
    ctr: 'left',
    position: 'right',
  }
  const map = {} as Record<GscChartMetric, 'left' | 'right'>
  if (active.length === 1) {
    map[active[0]] = 'left'
    return map
  }
  for (const key of active) {
    map[key] = preferred[key]
  }
  // If everything landed on one side, put the second metric on the other.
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
