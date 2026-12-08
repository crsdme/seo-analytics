import type { ReportDTO, ReportPeriod, ReportSnapshot } from '@seo/shared'
import { ExternalLink, FileBarChart, LoaderCircle, RefreshCw, Trash2, Upload } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { toApiError } from '@/api/errors'
import {
  useCreateReport,
  usePublishReport,
  useRefreshReport,
  useRemoveReports,
  useReport,
  useReports,
} from '@/api/hooks/report'
import { PermissionGate, SelectMenu } from '@/components'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Badge,
  Button,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui'
import { comparePageGoalMetrics, formatGoalNumber } from '@/utils/lib/goal-format'
import { cn } from '@/utils/lib/utils'

function statusBadge(status: ReportDTO['status']) {
  switch (status) {
    case 'ready':
      return 'border-emerald-500/25 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
    case 'syncing':
      return 'border-sky-500/25 bg-sky-500/10 text-sky-800 dark:text-sky-300'
    case 'failed':
      return 'border-destructive/25 bg-destructive/10 text-destructive'
  }
}

function SnapshotView({ snapshot }: { snapshot: ReportSnapshot }) {
  const { t } = useTranslation()
  return (
    <div className="space-y-4 px-4 pb-4">
      <div className="grid gap-2 sm:grid-cols-3">
        <div className="rounded-sm border px-3 py-2">
          <div className="text-xs text-muted-foreground">GSC clicks</div>
          <div className="text-lg font-semibold tabular-nums">
            {formatGoalNumber(snapshot.gsc?.clicks ?? 0)}
          </div>
        </div>
        <div className="rounded-sm border px-3 py-2">
          <div className="text-xs text-muted-foreground">GA sessions</div>
          <div className="text-lg font-semibold tabular-nums">
            {formatGoalNumber(snapshot.ga?.sessions ?? 0)}
          </div>
        </div>
        <div className="rounded-sm border px-3 py-2">
          <div className="text-xs text-muted-foreground">{t('page.overview.reports.linksOk')}</div>
          <div className="text-lg font-semibold tabular-nums">
            {snapshot.links.ok}/{snapshot.links.total}
          </div>
          <div className="text-[11px] text-muted-foreground">
            dofollow {snapshot.links.dofollow} · SERP {snapshot.links.serpFound}
          </div>
        </div>
      </div>

      {snapshot.goals.length > 0 ? (
        <div className="space-y-2">
          <h3 className="text-sm font-medium">{t('page.overview.reports.projectGoals')}</h3>
          <div className="space-y-1.5">
            {snapshot.goals.map(g => (
              <div key={g.id} className="flex items-center gap-2 rounded-sm border px-2.5 py-1.5 text-sm">
                <span className="min-w-0 flex-1 truncate">
                  {g.title || t(`page.overview.metric.${g.metric}`)}
                </span>
                <span className="tabular-nums text-muted-foreground">
                  {formatGoalNumber(g.current, g.metric)}/{formatGoalNumber(g.targetValue, g.metric)}
                </span>
                <Badge variant="outline" className="h-5 text-[10px] font-normal">
                  {t(`page.overview.status.${g.status}`)}
                </Badge>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {snapshot.pageGoals.length > 0 ? (
        <div className="space-y-2">
          <h3 className="text-sm font-medium">{t('page.overview.pageGoals')}</h3>
          <div className="space-y-1.5">
            {[...snapshot.pageGoals]
              .sort((a, b) => {
                const byPath = (a.pagePath || '').localeCompare(b.pagePath || '')
                if (byPath !== 0) return byPath
                return comparePageGoalMetrics(a.metric, b.metric)
              })
              .map(g => (
              <div key={g.id} className="flex items-center gap-2 rounded-sm border px-2.5 py-1.5 text-sm">
                <span className="min-w-0 flex-1 truncate text-muted-foreground">
                  {g.pagePath || '—'}
                </span>
                <span className="truncate text-xs">
                  {g.title || t(`page.overview.metric.${g.metric}`)}
                </span>
                <span className="tabular-nums text-muted-foreground">
                  {formatGoalNumber(g.current, g.metric)}/{formatGoalNumber(g.targetValue, g.metric)}
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  )
}

export function ReportsSection({ projectId }: { projectId: string }) {
  const { t } = useTranslation()
  const [period, setPeriod] = useState<ReportPeriod>('28d')
  const [openId, setOpenId] = useState<string | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)

  const list = useReports(
    { projectId, limit: 20 },
    {
      enabled: Boolean(projectId),
      // Poll while any report is syncing so finalize-on-read can complete.
      refetchInterval: 3000,
    },
  )
  const items = list.data?.items ?? []
  const detail = useReport(openId ?? undefined, {
    enabled: Boolean(openId),
    refetchInterval: openId ? 3000 : false,
  })
  const createReport = useCreateReport()
  const publishReport = usePublishReport()
  const refreshReport = useRefreshReport()
  const removeReports = useRemoveReports()
  const periodOptions = useMemo(
    () => [
      { value: '7d', label: t('page.overview.reports.period.7d') },
      { value: '28d', label: t('page.overview.reports.period.28d') },
    ],
    [t],
  )
  const detailBusy = createReport.isPending || publishReport.isPending || refreshReport.isPending

  async function onCreate() {
    try {
      const row = await createReport.mutateAsync({ projectId, period })
      toast.success(t('page.overview.reports.toast.created'))
      setConfirmOpen(false)
      setOpenId(row.id)
    }
    catch (err) {
      toast.error(toApiError(err).message)
    }
  }

  async function onRemove(id: string) {
    try {
      await removeReports.mutateAsync([id])
      toast.success(t('page.overview.reports.toast.removed'))
      if (openId === id) setOpenId(null)
    }
    catch (err) {
      toast.error(toApiError(err).message)
    }
  }

  async function onPublish(id: string) {
    try {
      await publishReport.mutateAsync(id)
      toast.success(t('page.overview.reports.toast.published'))
    }
    catch (err) {
      toast.error(toApiError(err).message)
    }
  }

  async function onRefresh(id: string) {
    try {
      await refreshReport.mutateAsync(id)
      toast.success(t('page.overview.reports.toast.refreshed'))
    }
    catch (err) {
      toast.error(toApiError(err).message)
    }
  }

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">{t('page.overview.reports.title')}</h2>
          <p className="text-sm text-muted-foreground">{t('page.overview.reports.description')}</p>
        </div>
        <PermissionGate permission="report.create">
          <div className="flex items-center gap-2">
            <div className="w-36">
              <SelectMenu
                options={periodOptions}
                value={period}
                onValueChange={v => setPeriod((typeof v === 'string' ? v : '28d') as ReportPeriod)}
              />
            </div>
            <Button onClick={() => setConfirmOpen(true)} disabled={createReport.isPending}>
              <FileBarChart className="size-4" />
              {t('page.overview.reports.create')}
            </Button>
          </div>
        </PermissionGate>
      </div>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('page.overview.reports.confirmTitle')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('page.overview.reports.confirmDescription', {
                period: t(`page.overview.reports.period.${period}`),
              })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={createReport.isPending}>
              {t('page.overview.reports.confirmCancel')}
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={createReport.isPending}
              onClick={(e) => {
                e.preventDefault()
                void onCreate()
              }}
            >
              {createReport.isPending
                ? <LoaderCircle className="size-4 animate-spin" />
                : null}
              {t('page.overview.reports.confirmAction')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {list.isLoading ? (
        <p className="text-sm text-muted-foreground">{t('form.loading')}</p>
      ) : items.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('page.overview.reports.empty')}</p>
      ) : (
        <div className="overflow-hidden rounded-sm border border-border/80">
          <div className="divide-y divide-border/70">
            {items.map(item => (
              <div key={item.id} className="flex items-center gap-3 px-3.5 py-2.5">
                <button
                  type="button"
                  className="min-w-0 flex-1 text-left"
                  onClick={() => setOpenId(item.id)}
                >
                  <div className="truncate text-sm font-medium">
                    {item.title
                      || t('page.overview.reports.untitled', {
                        period: t(`page.overview.reports.period.${item.period}`),
                      })}
                  </div>
                  <div className="mt-0.5 text-xs text-muted-foreground">
                    {item.periodStart} → {item.periodEnd}
                    {' · '}
                    {new Date(item.createdAt).toLocaleString()}
                  </div>
                </button>
                <Badge variant="outline" className={cn('font-normal', statusBadge(item.status))}>
                  {item.status === 'syncing' ? (
                    <span className="inline-flex items-center gap-1">
                      <LoaderCircle className="size-3 animate-spin" />
                      {t(`page.overview.reports.status.${item.status}`)}
                    </span>
                  ) : (
                    t(`page.overview.reports.status.${item.status}`)
                  )}
                </Badge>
                <PermissionGate permission="report.remove">
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    onClick={() => void onRemove(item.id)}
                    aria-label={t('table.delete')}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </PermissionGate>
              </div>
            ))}
          </div>
        </div>
      )}

      <Sheet open={Boolean(openId)} onOpenChange={(open) => { if (!open) setOpenId(null) }}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-xl" side="right">
          <SheetHeader>
            <SheetTitle>{t('page.overview.reports.detailTitle')}</SheetTitle>
            <SheetDescription>
              {detail.data
                ? `${detail.data.periodStart} → ${detail.data.periodEnd}`
                : t('form.loading')}
            </SheetDescription>
          </SheetHeader>
          {detail.data?.status === 'syncing' ? (
            <p className="px-4 text-sm text-muted-foreground">
              {t('page.overview.reports.syncingHint')}
            </p>
          ) : null}
          {detail.data?.syncError ? (
            <p className="px-4 text-sm text-destructive">{detail.data.syncError}</p>
          ) : null}
          {detail.data?.status === 'ready' || detail.data?.status === 'failed' ? (
            <div className="flex flex-wrap gap-2 px-4 pb-2">
              {detail.data.driveUrl ? (
                <Button
                  variant="outline"
                  size="sm"
                  render={<a href={detail.data.driveUrl} target="_blank" rel="noreferrer" />}
                >
                  <ExternalLink className="size-3.5" />
                  {t('page.overview.reports.openDrive')}
                </Button>
              ) : null}
              <PermissionGate permission="report.create">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void onRefresh(detail.data!.id)}
                  disabled={detailBusy}
                >
                  {refreshReport.isPending
                    ? <LoaderCircle className="size-3.5 animate-spin" />
                    : <RefreshCw className="size-3.5" />}
                  {t('page.overview.reports.refresh')}
                </Button>
                {detail.data.status === 'ready' ? (
                  <Button
                    size="sm"
                    variant={detail.data.driveUrl ? 'ghost' : 'default'}
                    onClick={() => void onPublish(detail.data!.id)}
                    disabled={detailBusy}
                  >
                    {publishReport.isPending
                      ? <LoaderCircle className="size-3.5 animate-spin" />
                      : <Upload className="size-3.5" />}
                    {t('page.overview.reports.publishDrive')}
                  </Button>
                ) : null}
              </PermissionGate>
            </div>
          ) : null}
          {detail.data?.snapshot ? <SnapshotView snapshot={detail.data.snapshot} /> : null}
        </SheetContent>
      </Sheet>
    </section>
  )
}
