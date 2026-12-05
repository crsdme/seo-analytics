import {
  isGscMonthPeriod,
  isGscPeriod,
  shiftGscMonth,
  type GscOverviewResponse,
  type GscPeriod,
} from '@seo/shared'
import { Download, Link2Off, RefreshCw } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Helmet } from 'react-helmet-async'
import { useTranslation } from 'react-i18next'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'

import { toApiError } from '@/api/errors'
import { useGoogleStatus } from '@/api/hooks/google-integration'
import { useGscOverview, useGscSyncStatus, useSyncGsc } from '@/api/hooks/gsc'
import { ActiveProjectEmptyState, PermissionGate, SetupCallout } from '@/components'
import { Button } from '@/components/ui'
import { useActiveProject } from '@/contexts/ActiveProjectContext'
import {
  isGoogleAuthExpiredError,
  toastGoogleAuthExpired,
} from '@/utils/google-auth-toast'
import { useDebounceCallback } from '@/utils/hooks'
import { ActionBar } from './components/action-bar'
import {
  DEFAULT_GSC_CHART_METRICS,
  readGscChartMetrics,
  toggleGscChartMetric,
  writeGscChartMetrics,
  type GscChartMetric,
  type GscChartMetricsState,
} from './components/chart-metrics'
import { downloadCsv } from './components/export-csv'
import { formatGscPeriodLabel } from './components/format-month'
import { KpiStrip } from './components/kpi-strip'
import { PagesTable } from './components/pages-table'
import { SeriesChart } from './components/series-chart'
import { TopPagesChart } from './components/top-pages-chart'

type TabId = 'series' | 'top' | 'pages'

const TABS: TabId[] = ['series', 'top', 'pages']
const emptySummary = { clicks: 0, impressions: 0, ctr: 0, position: 0 }

export function GscPage() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [tab, setTab] = useState<TabId>('series')
  const [watchSync, setWatchSync] = useState(false)
  const [chartMetrics, setChartMetrics] = useState<GscChartMetricsState>(DEFAULT_GSC_CHART_METRICS)
  const [searchInput, setSearchInput] = useState(params.get('search') ?? '')

  const { projectId } = useActiveProject()
  const periodParam = params.get('period') ?? '28d'
  const period: GscPeriod = isGscPeriod(periodParam) ? periodParam : '28d'
  const compareParam = params.get('comparePeriod')
  const comparePeriod: GscPeriod | undefined = compareParam && isGscPeriod(compareParam)
    ? compareParam
    : undefined
  const page = Math.max(1, Number(params.get('page') ?? '1') || 1)
  const limit = Math.min(100, Math.max(1, Number(params.get('limit') ?? '20') || 20))
  const search = params.get('search') ?? ''
  const sort = params.get('sort') ?? 'clicks:desc'

  const overview = useGscOverview({
    projectId,
    period,
    comparePeriod,
    page,
    limit,
    search,
    sort,
  })
  const sync = useSyncGsc()
  const google = useGoogleStatus()
  const data = overview.data
  const watchStatus = watchSync || data?.syncStatus === 'failed'
  const syncStatus = useGscSyncStatus(projectId, period, Boolean(watchStatus))
  const reconnectedAfterFail = Boolean(
    google.data?.updatedAt
    && syncStatus.data?.finishedAt
    && new Date(google.data.updatedAt).getTime()
      > new Date(syncStatus.data.finishedAt).getTime(),
  )
  // Require overview agreement so a stale React Query cache cannot keep the banner after a good sync.
  // Hide after Google reconnect that happened after the failed job.
  const authExpired = data?.syncStatus === 'failed'
    && syncStatus.data?.status === 'failed'
    && isGoogleAuthExpiredError(syncStatus.data?.error)
    && !reconnectedAfterFail
  const seenBusyRef = useRef(false)

  const syncBusy = syncStatus.data?.status === 'waiting'
    || syncStatus.data?.status === 'active'
    || data?.syncStatus === 'waiting'
    || data?.syncStatus === 'active'

  useEffect(() => {
    setChartMetrics(readGscChartMetrics())
  }, [])

  useEffect(() => {
    setSearchInput(search)
  }, [search])

  function onToggleMetric(key: GscChartMetric) {
    setChartMetrics((prev) => {
      const next = toggleGscChartMetric(prev, key)
      writeGscChartMetrics(next)
      return next
    })
  }

  useEffect(() => {
    if (data?.syncStatus === 'waiting' || data?.syncStatus === 'active') {
      setWatchSync(true)
    }
  }, [data?.syncStatus])

  useEffect(() => {
    if (!watchSync) {
      seenBusyRef.current = false
      return
    }
    const status = syncStatus.data?.status
    if (!status) return
    if (status === 'waiting' || status === 'active') {
      seenBusyRef.current = true
      return
    }
    // Ignore cached "failed" from a previous run until we actually saw this job start.
    if (!seenBusyRef.current) return

    if (status === 'completed') {
      setWatchSync(false)
      void overview.refetch()
      toast.success(t('page.gsc.syncDone'))
    }
    else if (status === 'failed') {
      setWatchSync(false)
      if (isGoogleAuthExpiredError(syncStatus.data?.error)) {
        toastGoogleAuthExpired(t, navigate, { titleKey: 'page.gsc.syncFailedAuthTitle' })
      }
      else {
        toast.error(t('page.gsc.syncFailed'))
      }
    }
    else if (status === 'idle' && !sync.isPending) {
      setWatchSync(false)
      void overview.refetch()
    }
  }, [
    watchSync,
    syncStatus.data?.status,
    syncStatus.data?.error,
    sync.isPending,
    overview,
    t,
    navigate,
  ])

  function patchParams(patch: Record<string, string | null | undefined>) {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries(patch)) {
      if (value === null || value === undefined || value === '') next.delete(key)
      else next.set(key, value)
    }
    setParams(next, { replace: true })
  }

  function setPeriod(value: GscPeriod) {
    const patch: Record<string, string | null | undefined> = {
      period: value,
      page: '1',
    }
    if (isGscMonthPeriod(value)) {
      if (!comparePeriod || comparePeriod === value) {
        patch.comparePeriod = shiftGscMonth(value, -1)
      }
    }
    else {
      patch.comparePeriod = null
    }
    patchParams(patch)
  }

  function setComparePeriod(value: GscPeriod | undefined) {
    patchParams({ comparePeriod: value ?? null })
  }

  const setSearchDebounced = useDebounceCallback((value: string) => {
    patchParams({ search: value || null, page: '1' })
  }, 300)

  async function onSync() {
    if (!projectId) return
    try {
      const result = await sync.mutateAsync({ projectId, period })
      setWatchSync(true)
      toast.message(
        result.enqueued ? t('page.gsc.syncEnqueued') : t('page.gsc.syncQueued'),
        { description: t('page.gsc.syncPendingHint') },
      )
    }
    catch (err) {
      toast.error(toApiError(err).message || t('toast.error'))
    }
  }

  function onExport() {
    if (!data) return
    try {
      exportTab(tab, data, period, t)
      toast.success(t('page.gsc.exportDone'))
    }
    catch {
      toast.error(t('toast.error'))
    }
  }

  const periodLabel = useMemo(
    () => formatGscPeriodLabel(period, i18n.language, t),
    [i18n.language, period, t],
  )

  const tabLabels = useMemo(
    () => ({
      series: t('page.gsc.seriesTitle'),
      top: t('page.gsc.topPagesTitle'),
      pages: t('page.gsc.pagesTitle'),
    }),
    [t],
  )

  return (
    <>
      <Helmet>
        <title>{t('page.gsc.title')}</title>
      </Helmet>

      <div className="space-y-6">
        <ActionBar
          projectId={projectId}
          period={period}
          comparePeriod={comparePeriod}
          syncPending={sync.isPending}
          syncBusy={Boolean(syncBusy)}
          onPeriodChange={setPeriod}
          onComparePeriodChange={setComparePeriod}
          onSync={() => void onSync()}
        />

        {!projectId && <ActiveProjectEmptyState hint={t('page.gsc.needProject')} />}

        {projectId && overview.isLoading && (
          <p className="text-sm text-muted-foreground">{t('form.loading')}</p>
        )}

        {projectId && data && !data.hasProperty && (
          <SetupCallout
            title={t('page.gsc.needProperty')}
            description={t('page.gsc.needPropertyHint')}
            actionLabel={t('page.gsc.needPropertyAction')}
            actionTo="/projects"
          />
        )}

        {projectId && data?.hasProperty && authExpired && (
          <SetupCallout
            title={t('page.gsc.authExpiredCallout')}
            description={t('page.gsc.authExpiredCalloutHint')}
            actionLabel={t('page.gsc.authExpiredAction')}
            actionTo="/settings/integrations"
            icon={<Link2Off className="size-5" />}
          />
        )}

        {projectId && data?.hasProperty && (
          <>
            <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm text-muted-foreground">
              <span>
                {data.periodStart}
                {' — '}
                {data.periodEnd}
                {data.comparePeriodStart && data.comparePeriodEnd && (
                  <>
                    {' · '}
                    {t('page.gsc.compareRange', {
                      start: data.comparePeriodStart,
                      end: data.comparePeriodEnd,
                    })}
                  </>
                )}
              </span>
              <span className={
                !syncBusy && data.syncedAt
                  && Date.now() - new Date(data.syncedAt).getTime() > 7 * 24 * 60 * 60 * 1000
                  ? 'text-destructive'
                  : undefined
              }
              >
                {syncBusy
                  ? t('page.gsc.syncPendingHint')
                  : data.syncedAt
                    ? (
                        <>
                          {t('page.gsc.syncedAt', { date: new Date(data.syncedAt).toLocaleString() })}
                          {Date.now() - new Date(data.syncedAt).getTime() > 7 * 24 * 60 * 60 * 1000
                            && (
                              <>
                                {' · '}
                                {t('page.gsc.staleWarning')}
                              </>
                            )}
                        </>
                      )
                    : t('page.gsc.neverSynced')}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-px">
              <div className="flex flex-wrap gap-1">
                {TABS.map(id => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setTab(id)}
                    className={`-mb-px border-b-2 px-3 py-2 text-sm transition-colors ${
                      tab === id
                        ? 'border-foreground font-medium text-foreground'
                        : 'border-transparent text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {tabLabels[id]}
                  </button>
                ))}
              </div>
              <PermissionGate permission="link.get">
                <Button variant="outline" size="sm" onClick={onExport}>
                  <Download />
                  {t('page.gsc.export')}
                </Button>
              </PermissionGate>
            </div>

            {tab === 'series' && (
              <section className="space-y-3">
                <KpiStrip
                  period={period}
                  summary={data.summary ?? emptySummary}
                  previousSummary={data.previousSummary ?? null}
                  comparePeriod={data.comparePeriod}
                  compareSummary={data.compareSummary}
                  selected={chartMetrics}
                  onToggle={onToggleMetric}
                />
                <SeriesChart
                  series={data.series}
                  metrics={chartMetrics}
                  syncBusy={sync.isPending || Boolean(syncBusy)}
                  onSync={() => void onSync()}
                />
              </section>
            )}
            {tab === 'top' && (
              <section>
                {data.hasPagesForPeriod
                  ? <TopPagesChart pages={data.topPages} />
                  : (
                      <SetupCallout
                        title={t('page.gsc.pagesNeedSync')}
                        description={t('page.gsc.pagesNeedSyncHint', { period: periodLabel })}
                        actionLabel={t('page.gsc.syncForPeriod', { period: periodLabel })}
                        onAction={() => void onSync()}
                        actionDisabled={sync.isPending || Boolean(syncBusy)}
                        actionPending={sync.isPending || Boolean(syncBusy)}
                        icon={<RefreshCw className="size-5" />}
                      />
                    )}
              </section>
            )}
            {tab === 'pages' && (
              <section>
                <PagesTable
                  pages={data.pages}
                  pagesMeta={data.pagesMeta}
                  search={searchInput}
                  sort={sort}
                  hasPagesForPeriod={data.hasPagesForPeriod}
                  syncBusy={sync.isPending || Boolean(syncBusy)}
                  periodLabel={periodLabel}
                  onSearchChange={(value) => {
                    setSearchInput(value)
                    setSearchDebounced(value)
                  }}
                  onSortChange={value => patchParams({ sort: value, page: '1' })}
                  onPageChange={(nextPage, nextLimit) => {
                    patchParams({
                      page: String(nextPage),
                      limit: String(nextLimit),
                    })
                  }}
                  onSyncPeriod={() => void onSync()}
                />
              </section>
            )}
          </>
        )}
      </div>
    </>
  )
}

function exportTab(
  tab: TabId,
  data: GscOverviewResponse,
  period: GscPeriod,
  t: (key: string) => string,
) {
  const stamp = `${period}_${data.periodStart}_${data.periodEnd}`
  if (tab === 'series') {
    downloadCsv(
      `gsc-series-${stamp}.csv`,
      [
        t('page.gsc.columns.date'),
        t('page.gsc.kpi.clicks'),
        t('page.gsc.kpi.impressions'),
        t('page.gsc.kpi.ctr'),
        t('page.gsc.kpi.position'),
      ],
      data.series.map(row => [
        row.date,
        row.clicks,
        row.impressions,
        (row.ctr * 100).toFixed(2),
        row.position.toFixed(1),
      ]),
    )
    return
  }

  const rows = tab === 'top' ? data.topPages : data.pages
  downloadCsv(
    `gsc-pages-${stamp}.csv`,
    [
      t('page.gsc.columns.page'),
      t('page.gsc.kpi.clicks'),
      t('page.gsc.kpi.impressions'),
      t('page.gsc.kpi.ctr'),
      t('page.gsc.kpi.position'),
    ],
    rows.map(row => [
      row.pageUrl,
      row.clicks,
      row.impressions,
      (row.ctr * 100).toFixed(2),
      row.position.toFixed(1),
    ]),
  )
}
