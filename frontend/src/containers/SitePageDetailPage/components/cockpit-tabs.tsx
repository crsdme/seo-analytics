import {
  isGscMonthPeriod,
  isGscPeriod,
  listRecentGscMonths,
  type GaOverviewSummary,
  type GscOverviewSummary,
  type GscPeriod,
  type LinkDTO,
  type SitePageCockpitResponse,
} from '@seo/shared'
import { ExternalLink, Loader2, RefreshCw } from 'lucide-react'
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

import { PermissionGate } from '@/components'
import {
  Badge,
  Button,
  ColorBadge,
  Select,
  SelectContent,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
  Skeleton,
} from '@/components/ui'
import { formatGscMonthLabel, formatGscPeriodLabel } from '@/containers/GscPage/components/format-month'

export type CockpitSyncProps = {
  onSync?: () => void
  syncBusy?: boolean
  syncPending?: boolean
}

const COMPARE_NONE = '__compare_none__'

export function CockpitPeriodBar({
  period,
  comparePeriod,
  onPeriodChange,
  onComparePeriodChange,
}: {
  period: GscPeriod
  comparePeriod?: GscPeriod
  onPeriodChange: (period: GscPeriod) => void
  onComparePeriodChange: (period: GscPeriod | undefined) => void
}) {
  const { t, i18n } = useTranslation()
  const months = useMemo(() => listRecentGscMonths(16), [])
  const showCompare = isGscMonthPeriod(period)

  const periodItems = useMemo(
    () => [
      { label: t('page.gsc.period.7d'), value: '7d' },
      { label: t('page.gsc.period.28d'), value: '28d' },
      { label: t('page.gsc.period.3m'), value: '3m' },
      { label: t('page.gsc.period.12m'), value: '12m' },
      ...months.map(m => ({
        label: formatGscMonthLabel(m, i18n.language),
        value: m,
      })),
    ],
    [i18n.language, months, t],
  )

  const compareItems = useMemo(
    () => [
      { label: t('page.gsc.compareNone'), value: COMPARE_NONE },
      ...months
        .filter(m => m !== period)
        .map(m => ({
          label: formatGscMonthLabel(m, i18n.language),
          value: m,
        })),
    ],
    [i18n.language, months, period, t],
  )

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select
        items={periodItems}
        value={period}
        onValueChange={(value) => {
          if (value && isGscPeriod(value)) onPeriodChange(value)
        }}
      >
        <SelectTrigger className="w-[180px]">
          <SelectValue />
        </SelectTrigger>
        <SelectContent alignItemWithTrigger={false}>
          <SelectItem value="7d">{t('page.gsc.period.7d')}</SelectItem>
          <SelectItem value="28d">{t('page.gsc.period.28d')}</SelectItem>
          <SelectItem value="3m">{t('page.gsc.period.3m')}</SelectItem>
          <SelectItem value="12m">{t('page.gsc.period.12m')}</SelectItem>
          <SelectSeparator />
          {months.map(m => (
            <SelectItem key={m} value={m}>
              {formatGscMonthLabel(m, i18n.language)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {showCompare && (
        <Select
          items={compareItems}
          value={comparePeriod ?? COMPARE_NONE}
          onValueChange={(value) => {
            if (!value || value === COMPARE_NONE) onComparePeriodChange(undefined)
            else if (isGscPeriod(value)) onComparePeriodChange(value)
          }}
        >
          <SelectTrigger className="w-[200px]">
            <SelectValue placeholder={t('page.gsc.comparePeriod')} />
          </SelectTrigger>
          <SelectContent alignItemWithTrigger={false}>
            {compareItems.map(item => (
              <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </div>
  )
}

export function SearchTab({
  data,
  isLoading,
  sync,
}: {
  data: SitePageCockpitResponse | undefined
  isLoading: boolean
  sync?: CockpitSyncProps
}) {
  const { t, i18n } = useTranslation()
  if (isLoading && !data) return <Skeleton className="h-32 w-full" />
  const search = data?.search
  if (!search) return null

  if (!search.hasProperty) {
    return (
      <EmptyState
        message={t('page.sitePageDetail.cockpit.needGsc')}
        actionHref="/projects"
        actionLabel={t('page.sitePageDetail.cockpit.openProjects')}
      />
    )
  }

  if (!search.metrics) {
    return (
      <EmptyState
        message={t('page.sitePageDetail.cockpit.noGscMetrics')}
        actionHref="/gsc"
        actionLabel={t('page.sitePageDetail.cockpit.openGsc')}
        sync={sync}
        syncLabel={t('page.gsc.sync')}
        syncBusyLabel={t('page.gsc.syncInProgress')}
      />
    )
  }

  return (
    <div className="space-y-4">
      <CockpitMeta
        matched={search.matchedPageUrl}
        syncedAt={search.syncedAt}
        range={`${search.periodStart} — ${search.periodEnd}`}
      />
      <GscKpi
        period={search.period}
        summary={search.metrics}
        comparePeriod={search.comparePeriod}
        compareSummary={search.compareMetrics}
        locale={i18n.language}
      />
    </div>
  )
}

export function TrafficTab({
  data,
  isLoading,
  sync,
}: {
  data: SitePageCockpitResponse | undefined
  isLoading: boolean
  sync?: CockpitSyncProps
}) {
  const { t, i18n } = useTranslation()
  if (isLoading && !data) return <Skeleton className="h-32 w-full" />
  const traffic = data?.traffic
  if (!traffic) return null

  if (!traffic.hasProperty) {
    return (
      <EmptyState
        message={t('page.sitePageDetail.cockpit.needGa')}
        actionHref="/projects"
        actionLabel={t('page.sitePageDetail.cockpit.openProjects')}
      />
    )
  }

  if (!traffic.metrics) {
    return (
      <EmptyState
        message={t('page.sitePageDetail.cockpit.noGaMetrics')}
        actionHref="/analytics"
        actionLabel={t('page.sitePageDetail.cockpit.openAnalytics')}
        sync={sync}
        syncLabel={t('page.analytics.sync')}
        syncBusyLabel={t('page.analytics.syncInProgress')}
      />
    )
  }

  return (
    <div className="space-y-4">
      <CockpitMeta
        matched={traffic.matchedPagePath}
        syncedAt={traffic.syncedAt}
        range={`${traffic.periodStart} — ${traffic.periodEnd}`}
      />
      <GaKpi
        period={traffic.period}
        summary={traffic.metrics}
        comparePeriod={traffic.comparePeriod}
        compareSummary={traffic.compareMetrics}
        locale={i18n.language}
      />
    </div>
  )
}

export function BacklinksTab({
  data,
  isLoading,
}: {
  data: SitePageCockpitResponse | undefined
  isLoading: boolean
}) {
  const { t } = useTranslation()
  if (isLoading && !data) return <Skeleton className="h-32 w-full" />
  const items = data?.backlinks.items ?? []
  const total = data?.backlinks.total ?? 0

  if (items.length === 0) {
    return (
      <EmptyState
        message={t('page.sitePageDetail.cockpit.noBacklinks')}
        actionHref="/links"
        actionLabel={t('page.sitePageDetail.cockpit.openLinks')}
      />
    )
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        {t('page.sitePageDetail.cockpit.backlinksCount', { count: total })}
      </p>
      <div className="overflow-hidden rounded-sm border">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-left">
            <tr>
              <th className="px-3 py-2 font-medium">{t('page.sitePageDetail.cockpit.donor')}</th>
              <th className="px-3 py-2 font-medium">{t('page.sitePageDetail.links.anchor')}</th>
              <th className="px-3 py-2 font-medium">{t('page.links.columns.category')}</th>
              <th className="px-3 py-2 font-medium">{t('page.links.columns.status')}</th>
            </tr>
          </thead>
          <tbody>
            {items.map(link => (
              <BacklinkRow key={link.id} link={link} />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function BacklinkRow({ link }: { link: LinkDTO }) {
  const { t } = useTranslation()
  return (
    <tr className="border-t align-top">
      <td className="px-3 py-2">
        <a href={link.sourceUrl} target="_blank" rel="noreferrer" className="break-all text-primary hover:underline">
          {link.sourceUrl}
        </a>
      </td>
      <td className="px-3 py-2">{link.expectedAnchor || '—'}</td>
      <td className="px-3 py-2">
        {link.categoryName
          ? <ColorBadge color={link.categoryColor ?? '#64748b'}>{link.categoryName}</ColorBadge>
          : '—'}
      </td>
      <td className="px-3 py-2">
        <div className="flex flex-wrap gap-1">
          <Badge variant="secondary">{t(`page.links.status.${link.status}`)}</Badge>
          <Link to={`/links?search=${encodeURIComponent(link.sourceUrl)}`} className="text-xs text-muted-foreground hover:text-foreground">
            <ExternalLink className="inline h-3.5 w-3.5" />
          </Link>
        </div>
      </td>
    </tr>
  )
}

function CockpitMeta({
  matched,
  syncedAt,
  range,
}: {
  matched: string | null
  syncedAt: string | null
  range: string
}) {
  const { t } = useTranslation()
  return (
    <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
      <span>{t('page.sitePageDetail.cockpit.range', { range })}</span>
      {matched && <span className="font-mono">{matched}</span>}
      <span>
        {syncedAt
          ? t('page.gsc.syncedAt', { date: new Date(syncedAt).toLocaleString() })
          : t('page.gsc.neverSynced')}
      </span>
    </div>
  )
}

function EmptyState({
  message,
  actionHref,
  actionLabel,
  sync,
  syncLabel,
  syncBusyLabel,
}: {
  message: string
  actionHref: string
  actionLabel: string
  sync?: CockpitSyncProps
  syncLabel?: string
  syncBusyLabel?: string
}) {
  const busy = Boolean(sync?.syncBusy || sync?.syncPending)
  return (
    <div className="space-y-3 rounded-sm border border-dashed p-6 text-sm">
      <p className="text-muted-foreground">{message}</p>
      <div className="flex flex-wrap items-center gap-3">
        {sync?.onSync && (
          <PermissionGate permission="link.check">
            <Button size="sm" onClick={sync.onSync} disabled={busy}>
              <RefreshCw className={busy ? 'animate-spin' : undefined} />
              {busy ? (syncBusyLabel ?? syncLabel) : syncLabel}
            </Button>
          </PermissionGate>
        )}
        <Link to={actionHref} className="inline-flex items-center gap-1 text-primary hover:underline">
          {actionLabel}
          <ExternalLink className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  )
}

function GscKpi({
  period,
  summary,
  comparePeriod,
  compareSummary,
  locale,
}: {
  period: GscPeriod
  summary: GscOverviewSummary
  comparePeriod: GscPeriod | null
  compareSummary: GscOverviewSummary | null
  locale: string
}) {
  const { t } = useTranslation()
  const sideBySide = Boolean(comparePeriod && compareSummary)
  const primaryLabel = formatGscPeriodLabel(period, locale, t)
  const compareLabel = comparePeriod ? formatGscPeriodLabel(comparePeriod, locale, t) : ''

  const metrics = [
    { key: 'clicks', label: t('page.gsc.kpi.clicks'), format: (s: GscOverviewSummary) => formatInt(s.clicks), pick: (s: GscOverviewSummary) => s.clicks, invert: false },
    { key: 'impressions', label: t('page.gsc.kpi.impressions'), format: (s: GscOverviewSummary) => formatInt(s.impressions), pick: (s: GscOverviewSummary) => s.impressions, invert: false },
    { key: 'ctr', label: t('page.gsc.kpi.ctr'), format: (s: GscOverviewSummary) => `${(s.ctr * 100).toFixed(2)}%`, pick: (s: GscOverviewSummary) => s.ctr, invert: false },
    { key: 'position', label: t('page.gsc.kpi.position'), format: (s: GscOverviewSummary) => (s.position > 0 ? s.position.toFixed(1) : '—'), pick: (s: GscOverviewSummary) => s.position, invert: true },
  ] as const

  if (sideBySide && compareSummary && comparePeriod) {
    return (
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {metrics.map((item) => {
          const delta = deltaPct(item.pick(summary), item.pick(compareSummary), item.invert)
          return (
            <div key={item.key} className="rounded-sm border p-3">
              <div className="text-xs uppercase tracking-wide text-muted-foreground">{item.label}</div>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <div>
                  <div className="text-[11px] text-muted-foreground">{primaryLabel}</div>
                  <div className="text-xl font-semibold tabular-nums">{item.format(summary)}</div>
                </div>
                <div>
                  <div className="text-[11px] text-muted-foreground">{compareLabel}</div>
                  <div className="text-xl font-semibold tabular-nums text-muted-foreground">
                    {item.format(compareSummary)}
                  </div>
                </div>
              </div>
              {delta && (
                <div className={`mt-2 text-xs tabular-nums ${deltaClass(delta.better)}`}>
                  {delta.label}
                  {' '}
                  {t('page.gsc.vsCompare')}
                </div>
              )}
            </div>
          )
        })}
      </div>
    )
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {metrics.map(item => (
        <div key={item.key} className="rounded-sm border p-3">
          <div className="text-xs uppercase tracking-wide text-muted-foreground">{item.label}</div>
          <div className="mt-1 text-2xl font-semibold tabular-nums">{item.format(summary)}</div>
        </div>
      ))}
    </div>
  )
}

function GaKpi({
  period,
  summary,
  comparePeriod,
  compareSummary,
  locale,
}: {
  period: GscPeriod
  summary: GaOverviewSummary
  comparePeriod: GscPeriod | null
  compareSummary: GaOverviewSummary | null
  locale: string
}) {
  const { t } = useTranslation()
  const sideBySide = Boolean(comparePeriod && compareSummary)
  const primaryLabel = formatGscPeriodLabel(period, locale, t)
  const compareLabel = comparePeriod ? formatGscPeriodLabel(comparePeriod, locale, t) : ''

  const metrics = [
    { key: 'sessions', label: t('page.analytics.kpi.sessions'), format: (s: GaOverviewSummary) => formatInt(s.sessions), pick: (s: GaOverviewSummary) => s.sessions },
    { key: 'totalUsers', label: t('page.analytics.kpi.totalUsers'), format: (s: GaOverviewSummary) => formatInt(s.totalUsers), pick: (s: GaOverviewSummary) => s.totalUsers },
    { key: 'engagedSessions', label: t('page.analytics.kpi.engagedSessions'), format: (s: GaOverviewSummary) => formatInt(s.engagedSessions), pick: (s: GaOverviewSummary) => s.engagedSessions },
    { key: 'engagementRate', label: t('page.analytics.kpi.engagementRate'), format: (s: GaOverviewSummary) => `${(s.engagementRate * 100).toFixed(1)}%`, pick: (s: GaOverviewSummary) => s.engagementRate },
  ] as const

  if (sideBySide && compareSummary && comparePeriod) {
    return (
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {metrics.map((item) => {
          const delta = deltaPct(item.pick(summary), item.pick(compareSummary), false)
          return (
            <div key={item.key} className="rounded-sm border p-3">
              <div className="text-xs uppercase tracking-wide text-muted-foreground">{item.label}</div>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <div>
                  <div className="text-[11px] text-muted-foreground">{primaryLabel}</div>
                  <div className="text-xl font-semibold tabular-nums">{item.format(summary)}</div>
                </div>
                <div>
                  <div className="text-[11px] text-muted-foreground">{compareLabel}</div>
                  <div className="text-xl font-semibold tabular-nums text-muted-foreground">
                    {item.format(compareSummary)}
                  </div>
                </div>
              </div>
              {delta && (
                <div className={`mt-2 text-xs tabular-nums ${deltaClass(delta.better)}`}>
                  {delta.label}
                  {' '}
                  {t('page.analytics.vsCompare')}
                </div>
              )}
            </div>
          )
        })}
      </div>
    )
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {metrics.map(item => (
        <div key={item.key} className="rounded-sm border p-3">
          <div className="text-xs uppercase tracking-wide text-muted-foreground">{item.label}</div>
          <div className="mt-1 text-2xl font-semibold tabular-nums">{item.format(summary)}</div>
        </div>
      ))}
    </div>
  )
}

function formatInt(n: number) {
  return new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 }).format(n)
}

function deltaPct(current: number, previous: number, invert: boolean) {
  if (previous === 0) {
    if (current === 0) return { label: '0%', better: null as boolean | null }
    return { label: '+100%', better: invert ? false : true }
  }
  const pct = ((current - previous) / Math.abs(previous)) * 100
  const sign = pct > 0 ? '+' : ''
  const better = pct === 0 ? null : invert ? pct < 0 : pct > 0
  return { label: `${sign}${pct.toFixed(1)}%`, better }
}

function deltaClass(better: boolean | null) {
  if (better === null) return 'text-muted-foreground'
  return better ? 'text-emerald-600' : 'text-rose-600'
}

export function CockpitLoadingHint({ show }: { show: boolean }) {
  if (!show) return null
  return (
    <div className="inline-flex items-center gap-2 text-xs text-muted-foreground">
      <Loader2 className="h-3.5 w-3.5 animate-spin" />
    </div>
  )
}
