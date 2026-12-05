import type { GaOverviewSummary, GaPeriod } from '@seo/shared'
import { useTranslation } from 'react-i18next'

import { cn } from '@/utils/lib/utils'
import {
  GA_METRIC_COLORS,
  type GaChartMetric,
  type GaChartMetricsState,
} from './chart-metrics'
import { formatGaPeriodLabel } from './format-month'

type MetricDef = {
  key: GaChartMetric
  label: string
  format: (s: GaOverviewSummary) => string
  pick: (s: GaOverviewSummary) => number
  delta: (current: number, previous: number) => { label: string; better: boolean | null } | null
}

export function KpiStrip({
  period,
  summary,
  previousSummary,
  comparePeriod,
  compareSummary,
  selected,
  onToggle,
}: {
  period: GaPeriod
  summary: GaOverviewSummary
  previousSummary: GaOverviewSummary | null
  comparePeriod: GaPeriod | null
  compareSummary: GaOverviewSummary | null
  selected: GaChartMetricsState
  onToggle: (key: GaChartMetric) => void
}) {
  const { t, i18n } = useTranslation()
  const sideBySide = Boolean(comparePeriod && compareSummary)

  const metrics: MetricDef[] = [
    {
      key: 'sessions',
      label: t('page.analytics.kpi.sessions'),
      format: s => formatCompact(s.sessions, i18n.language),
      pick: s => s.sessions,
      delta: deltaPct,
    },
    {
      key: 'totalUsers',
      label: t('page.analytics.kpi.totalUsers'),
      format: s => formatCompact(s.totalUsers, i18n.language),
      pick: s => s.totalUsers,
      delta: deltaPct,
    },
    {
      key: 'engagedSessions',
      label: t('page.analytics.kpi.engagedSessions'),
      format: s => formatCompact(s.engagedSessions, i18n.language),
      pick: s => s.engagedSessions,
      delta: deltaPct,
    },
    {
      key: 'engagementRate',
      label: t('page.analytics.kpi.engagementRate'),
      format: s => `${(s.engagementRate * 100).toFixed(1)}%`,
      pick: s => s.engagementRate,
      delta: deltaPct,
    },
  ]

  const primaryLabel = formatGaPeriodLabel(period, i18n.language, t)
  const compareLabel = comparePeriod
    ? formatGaPeriodLabel(comparePeriod, i18n.language, t)
    : ''

  return (
    <div className="space-y-2">
      {sideBySide && comparePeriod && (
        <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
          <span>
            <span className="mr-2 inline-block size-2 rounded-sm bg-foreground" />
            {primaryLabel}
          </span>
          <span>
            <span className="mr-2 inline-block size-2 rounded-sm bg-muted-foreground/50" />
            {compareLabel}
          </span>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {metrics.map((item) => {
          const active = selected[item.key]
          const color = GA_METRIC_COLORS[item.key]
          const delta = sideBySide && compareSummary
            ? item.delta(item.pick(summary), item.pick(compareSummary))
            : previousSummary
              ? item.delta(item.pick(summary), item.pick(previousSummary))
              : null
          const deltaLabel = sideBySide
            ? t('page.analytics.vsCompare')
            : t('page.analytics.vsPreviousMonth')

          return (
            <button
              key={item.key}
              type="button"
              onClick={() => onToggle(item.key)}
              aria-pressed={active}
              className={cn(
                'relative flex min-h-[5.5rem] flex-col items-start overflow-hidden rounded-lg border p-3 text-left transition-colors',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                active
                  ? 'border-transparent text-foreground shadow-sm'
                  : 'border-border/80 bg-background text-foreground hover:border-foreground/25',
              )}
              style={active
                ? {
                    backgroundColor: `color-mix(in oklab, ${color} 16%, var(--background))`,
                    boxShadow: `inset 0 -3px 0 ${color}`,
                  }
                : undefined}
            >
              <div className="flex w-full items-start justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  {item.label}
                </span>
                <span
                  className={cn(
                    'mt-0.5 flex size-3.5 shrink-0 items-center justify-center rounded-sm border text-[10px] font-bold leading-none',
                    active ? 'border-transparent text-white' : 'border-muted-foreground/40',
                  )}
                  style={active ? { backgroundColor: color } : undefined}
                  aria-hidden
                >
                  {active ? '✓' : null}
                </span>
              </div>

              {sideBySide && compareSummary
                ? (
                    <div className="mt-2 grid w-full grid-cols-2 gap-2">
                      <div>
                        <div className="text-[10px] text-muted-foreground">{primaryLabel}</div>
                        <div className="text-xl font-semibold tabular-nums tracking-tight">
                          {item.format(summary)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-muted-foreground">{compareLabel}</div>
                        <div className="text-xl font-semibold tabular-nums tracking-tight text-muted-foreground">
                          {item.format(compareSummary)}
                        </div>
                      </div>
                    </div>
                  )
                : (
                    <div className="mt-2 text-2xl font-semibold tabular-nums tracking-tight">
                      {item.format(summary)}
                    </div>
                  )}

              {delta && (
                <div
                  className={cn(
                    'mt-auto pt-2 text-xs tabular-nums',
                    delta.better === null
                      ? 'text-muted-foreground'
                      : delta.better
                        ? 'text-emerald-600'
                        : 'text-rose-600',
                  )}
                >
                  {delta.label}
                  {' '}
                  {deltaLabel}
                </div>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function formatCompact(n: number, locale: string) {
  return new Intl.NumberFormat(locale, {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(n)
}

function deltaPct(current: number, previous: number) {
  if (previous === 0) {
    if (current === 0) return { label: '0%', better: null as boolean | null }
    return { label: '+100%', better: true }
  }
  const pct = ((current - previous) / Math.abs(previous)) * 100
  const sign = pct > 0 ? '+' : ''
  return {
    label: `${sign}${pct.toFixed(1)}%`,
    better: pct === 0 ? null : pct > 0,
  }
}
