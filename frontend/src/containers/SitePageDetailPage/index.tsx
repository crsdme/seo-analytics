import {
  isGscMonthPeriod,
  isGscPeriod,
  shiftGscMonth,
  type GscPeriod,
} from '@seo/shared'
import { ArrowLeft, ExternalLink, FilePenLine, Loader2, RefreshCw, ScanSearch } from 'lucide-react'
import { Helmet } from 'react-helmet-async'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import type {
  SitePageHeading,
  SitePageHeadingsSummary,
  SitePageHreflang,
  SitePageImage,
  SitePageImagesSummary,
  SitePageLinkedTextDocument,
  SitePageLinksSummary,
  SitePageOutgoingLink,
  SitePageReferenceDTO,
  SitePageSnapshotDTO,
} from '@seo/shared'

import { toApiError } from '@/api/errors'
import { useGaSyncStatus, useSyncGa } from '@/api/hooks/analytics'
import { useGscSyncStatus, useSyncGsc } from '@/api/hooks/gsc'
import {
  isGoogleAuthExpiredError,
  toastGoogleAuthExpired,
} from '@/utils/google-auth-toast'
import {
  useAuditSitePages,
  useIsSitePageAuditing,
  useIsSitePageRefSyncing,
  useSitePage,
  useSitePageAuditWatcher,
  useSitePageCockpit,
  useSitePageRefSyncWatcher,
  useSitePageSnapshots,
  useSyncSitePageReferences,
} from '@/api/hooks/site-page'
import { PermissionGate, ProjectFavicon } from '@/components'
import {
  Badge,
  Button,
  ColorBadge,
  Skeleton,
} from '@/components/ui'
import {
  BacklinksTab,
  CockpitLoadingHint,
  CockpitPeriodBar,
  SearchTab,
  TrafficTab,
} from './components/cockpit-tabs'
import { DocumentsTab } from './components/documents-tab'
import { KeywordsTab } from './components/keywords-tab'
import { HealthStrip, KeywordPresenceOverview } from './components/overview-health'
import { PageGoalsStrip } from './components/page-goals-strip'

type TabId =
  | 'overview'
  | 'meta'
  | 'images'
  | 'links'
  | 'headings'
  | 'content'
  | 'keywords'
  | 'documents'
  | 'history'
  | 'search'
  | 'traffic'
  | 'backlinks'

const TAB_IDS: TabId[] = [
  'overview',
  'meta',
  'images',
  'links',
  'headings',
  'content',
  'keywords',
  'documents',
  'search',
  'traffic',
  'backlinks',
  'history',
]

const COCKPIT_TABS: TabId[] = ['search', 'traffic', 'backlinks', 'overview']

function parseTab(value: string | null): TabId {
  if (value && (TAB_IDS as string[]).includes(value)) return value as TabId
  return 'overview'
}

function parsePeriod(value: string | null): GscPeriod {
  return value && isGscPeriod(value) ? value : '28d'
}

function parseComparePeriod(value: string | null, period: GscPeriod): GscPeriod | undefined {
  if (!isGscMonthPeriod(period)) return undefined
  if (value && isGscPeriod(value) && value !== period) return value
  return undefined
}

export function SitePageDetailPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const [params, setParams] = useSearchParams()
  const tab = parseTab(params.get('tab'))
  const period = parsePeriod(params.get('period'))
  const comparePeriod = parseComparePeriod(params.get('comparePeriod'), period)
  const [watchGscSync, setWatchGscSync] = useState(false)
  const [watchGaSync, setWatchGaSync] = useState(false)
  const seenGscBusyRef = useRef(false)
  const seenGaBusyRef = useRef(false)

  useSitePageAuditWatcher()
  useSitePageRefSyncWatcher()
  const page = useSitePage(id)
  const snapshots = useSitePageSnapshots(id, tab === 'history')
  const cockpitEnabled = COCKPIT_TABS.includes(tab)
  const cockpit = useSitePageCockpit(id, period, comparePeriod, cockpitEnabled)
  const audit = useAuditSitePages()
  const isAuditing = useIsSitePageAuditing(id)
  const syncRef = useSyncSitePageReferences()
  const isRefSyncing = useIsSitePageRefSyncing(id)
  const syncGsc = useSyncGsc()
  const syncGa = useSyncGa()
  const projectId = page.data?.projectId
  const gscSyncStatus = useGscSyncStatus(projectId, period, watchGscSync)
  const gaSyncStatus = useGaSyncStatus(projectId, period, watchGaSync)

  const data = page.data
  const latest = data?.latestSnapshot ?? null
  const reference = data?.reference ?? null
  const auditBusy = audit.isPending || isAuditing
  const refSyncBusy = syncRef.isPending || isRefSyncing
  const gscSyncBusy = gscSyncStatus.data?.status === 'waiting'
    || gscSyncStatus.data?.status === 'active'
  const gaSyncBusy = gaSyncStatus.data?.status === 'waiting'
    || gaSyncStatus.data?.status === 'active'

  const tabs = useMemo(
    () => [
      { id: 'overview' as const, label: t('page.sitePageDetail.tabs.overview') },
      { id: 'meta' as const, label: t('page.sitePageDetail.tabs.meta') },
      { id: 'images' as const, label: t('page.sitePageDetail.tabs.images') },
      { id: 'links' as const, label: t('page.sitePageDetail.tabs.links') },
      { id: 'headings' as const, label: t('page.sitePageDetail.tabs.headings') },
      { id: 'content' as const, label: t('page.sitePageDetail.tabs.content') },
      { id: 'keywords' as const, label: t('page.sitePageDetail.tabs.keywords') },
      { id: 'documents' as const, label: t('page.sitePageDetail.tabs.documents') },
      { id: 'search' as const, label: t('page.sitePageDetail.tabs.search') },
      { id: 'traffic' as const, label: t('page.sitePageDetail.tabs.traffic') },
      { id: 'backlinks' as const, label: t('page.sitePageDetail.tabs.backlinks') },
      { id: 'history' as const, label: t('page.sitePageDetail.tabs.history') },
    ],
    [t],
  )

  function patchParams(patch: Record<string, string | null | undefined>) {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries(patch)) {
      if (value === null || value === undefined || value === '') next.delete(key)
      else next.set(key, value)
    }
    setParams(next, { replace: true })
  }

  function setTab(next: TabId) {
    patchParams({ tab: next === 'overview' ? null : next })
  }

  function onPeriodChange(next: GscPeriod) {
    const patch: Record<string, string | null | undefined> = { period: next === '28d' ? null : next }
    if (isGscMonthPeriod(next)) {
      const currentCompare = comparePeriod
      patch.comparePeriod = !currentCompare || currentCompare === next
        ? shiftGscMonth(next, -1)
        : currentCompare
    }
    else {
      patch.comparePeriod = null
    }
    patchParams(patch)
  }

  function onComparePeriodChange(next: GscPeriod | undefined) {
    patchParams({ comparePeriod: next ?? null })
  }

  useEffect(() => {
    if (!watchGscSync) {
      seenGscBusyRef.current = false
      return
    }
    const status = gscSyncStatus.data?.status
    if (!status) return
    if (status === 'waiting' || status === 'active') {
      seenGscBusyRef.current = true
      return
    }
    if (!seenGscBusyRef.current) return

    if (status === 'completed') {
      setWatchGscSync(false)
      void cockpit.refetch()
      toast.success(t('page.gsc.syncDone'))
    }
    else if (status === 'failed') {
      setWatchGscSync(false)
      if (isGoogleAuthExpiredError(gscSyncStatus.data?.error)) {
        toastGoogleAuthExpired(t, navigate, { titleKey: 'page.gsc.syncFailedAuthTitle' })
      }
      else {
        toast.error(t('page.gsc.syncFailed'))
      }
    }
    else if (status === 'idle' && !syncGsc.isPending) {
      setWatchGscSync(false)
      void cockpit.refetch()
    }
  }, [
    watchGscSync,
    gscSyncStatus.data?.status,
    gscSyncStatus.data?.error,
    syncGsc.isPending,
    cockpit,
    t,
    navigate,
  ])

  useEffect(() => {
    if (!watchGaSync) {
      seenGaBusyRef.current = false
      return
    }
    const status = gaSyncStatus.data?.status
    if (!status) return
    if (status === 'waiting' || status === 'active') {
      seenGaBusyRef.current = true
      return
    }
    if (!seenGaBusyRef.current) return

    if (status === 'completed') {
      setWatchGaSync(false)
      void cockpit.refetch()
      toast.success(t('page.analytics.syncDone'))
    }
    else if (status === 'failed') {
      setWatchGaSync(false)
      if (isGoogleAuthExpiredError(gaSyncStatus.data?.error)) {
        toastGoogleAuthExpired(t, navigate, { titleKey: 'page.analytics.syncFailedAuthTitle' })
      }
      else {
        toast.error(t('page.analytics.syncFailed'))
      }
    }
    else if (status === 'idle' && !syncGa.isPending) {
      setWatchGaSync(false)
      void cockpit.refetch()
    }
  }, [
    watchGaSync,
    gaSyncStatus.data?.status,
    gaSyncStatus.data?.error,
    syncGa.isPending,
    cockpit,
    t,
    navigate,
  ])

  async function onAudit() {
    if (!id || auditBusy) return
    try {
      await audit.mutateAsync([id])
    }
    catch (err) {
      toast.error(toApiError(err).message || t('toast.error'))
    }
  }

  async function onSyncReference() {
    if (!id || refSyncBusy) return
    try {
      await syncRef.mutateAsync([id])
    }
    catch (err) {
      toast.error(toApiError(err).message || t('toast.error'))
    }
  }

  async function onSyncGsc() {
    if (!projectId) return
    try {
      const result = await syncGsc.mutateAsync({ projectId, period })
      setWatchGscSync(true)
      toast.message(
        result.enqueued ? t('page.gsc.syncEnqueued') : t('page.gsc.syncQueued'),
        { description: t('page.gsc.syncPendingHint') },
      )
    }
    catch (err) {
      toast.error(toApiError(err).message || t('toast.error'))
    }
  }

  async function onSyncGa() {
    if (!projectId) return
    try {
      const result = await syncGa.mutateAsync({ projectId, period })
      setWatchGaSync(true)
      toast.message(
        result.enqueued ? t('page.analytics.syncEnqueued') : t('page.analytics.syncQueued'),
        { description: t('page.analytics.syncPendingHint') },
      )
    }
    catch (err) {
      toast.error(toApiError(err).message || t('toast.error'))
    }
  }

  const gscSyncProps = {
    onSync: () => void onSyncGsc(),
    syncBusy: gscSyncBusy,
    syncPending: syncGsc.isPending,
  }
  const gaSyncProps = {
    onSync: () => void onSyncGa(),
    syncBusy: gaSyncBusy,
    syncPending: syncGa.isPending,
  }

  if (page.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-40 w-full" />
      </div>
    )
  }

  if (!data) {
    return (
      <div className="space-y-4">
        <Link to="/site-pages" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" />
          {t('page.sitePageDetail.back')}
        </Link>
        <p>{t('page.sitePageDetail.notFound')}</p>
      </div>
    )
  }

  return (
    <>
      <Helmet>
        <title>{data.path}</title>
      </Helmet>

      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-2">
            <Link to="/site-pages" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
              <ArrowLeft className="h-4 w-4" />
              {t('page.sitePageDetail.back')}
            </Link>
            <h1 className="truncate text-2xl font-bold tracking-tight">{data.path}</h1>
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              {data.projectName && (
                <Badge variant="secondary" className="gap-1.5 font-normal">
                  {data.projectDomain
                    ? <ProjectFavicon domain={data.projectDomain} name={data.projectName} size="sm" />
                    : null}
                  {data.projectName}
                </Badge>
              )}
              {data.groups.map(group => (
                <ColorBadge key={group.id} color={group.color}>{group.name}</ColorBadge>
              ))}
              <Badge variant="secondary">{t(`page.sitePages.source.${data.source}`)}</Badge>
              {data.archivedAt && <Badge variant="outline">{t('page.sitePages.archived')}</Badge>}
              {isAuditing && (
                <Badge variant="outline" className="gap-1.5">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  {t('page.sitePages.auditInProgress')}
                </Badge>
              )}
              <a
                href={data.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 hover:text-foreground"
              >
                {data.url}
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <PermissionGate permission={['text.check', 'other.admin']}>
              <Button variant="outline" render={<Link to={`/text-editor?sitePageId=${data.id}`} />}>
                <FilePenLine />
                {t('nav.textStudio')}
              </Button>
            </PermissionGate>
            <PermissionGate permission="site-page.audit">
              <Button onClick={() => void onAudit()} disabled={auditBusy}>
                {isAuditing || audit.isPending
                  ? <Loader2 className="animate-spin" />
                  : <ScanSearch />}
                {isAuditing ? t('page.sitePages.auditInProgress') : t('page.sitePages.audit')}
              </Button>
            </PermissionGate>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
          <div className="flex flex-wrap gap-2">
            {tabs.map(item => (
              <Button
                key={item.id}
                size="sm"
                variant={tab === item.id ? 'default' : 'ghost'}
                onClick={() => setTab(item.id)}
              >
                {item.label}
              </Button>
            ))}
          </div>
          {(tab === 'search' || tab === 'traffic' || tab === 'overview') && (
            <div className="flex items-center gap-2">
              <CockpitLoadingHint show={cockpit.isFetching} />
              <CockpitPeriodBar
                period={period}
                comparePeriod={comparePeriod}
                onPeriodChange={onPeriodChange}
                onComparePeriodChange={onComparePeriodChange}
              />
            </div>
          )}
        </div>

        {tab === 'overview' && (
          <div className="space-y-6">
            <HealthStrip page={data} cockpit={cockpit.data} isLoading={cockpit.isLoading} />
            {projectId ? (
              <PageGoalsStrip projectId={projectId} sitePageId={data.id} />
            ) : null}
            <div className="grid gap-4 md:grid-cols-2">
              <InfoCard label={t('page.sitePages.columns.source')} value={t(`page.sitePages.source.${data.source}`)} />
              <InfoCard
                label={t('page.sitePages.columns.lastAuditedAt')}
                value={data.lastAuditedAt ? new Date(data.lastAuditedAt).toLocaleString() : '—'}
              />
              <InfoCard label={t('page.sitePages.columns.title')} value={latest?.title || '—'} />
              <InfoCard label="H1" value={latest?.h1 || '—'} />
              <InfoCard
                label={t('page.sitePageDetail.httpStatus')}
                value={latest?.httpStatus != null ? String(latest.httpStatus) : '—'}
              />
              <InfoCard label={t('page.sitePages.columns.keywords')} value={String(data.keywords.length)} />
              {latest?.linksSummary && (
                <>
                  <InfoCard label={t('page.sitePageDetail.links.internal')} value={String(latest.linksSummary.internal)} />
                  <InfoCard label={t('page.sitePageDetail.links.external')} value={String(latest.linksSummary.external)} />
                </>
              )}
              {latest?.imagesSummary && (
                <>
                  <InfoCard label={t('page.sitePageDetail.images.withAlt')} value={String(latest.imagesSummary.withAlt)} />
                  <InfoCard label={t('page.sitePageDetail.images.withoutAlt')} value={String(latest.imagesSummary.withoutAlt)} />
                </>
              )}
            </div>
            <div className="space-y-2">
              <h2 className="text-sm font-medium">{t('page.sitePageDetail.tabs.keywords')}</h2>
              <KeywordPresenceOverview
                checks={data.keywordChecks}
                onOpenKeywords={() => setTab('keywords')}
              />
            </div>
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="space-y-2">
                <h2 className="text-sm font-medium">{t('page.sitePageDetail.tabs.search')}</h2>
                <SearchTab data={cockpit.data} isLoading={cockpit.isLoading} sync={gscSyncProps} />
              </div>
              <div className="space-y-2">
                <h2 className="text-sm font-medium">{t('page.sitePageDetail.tabs.traffic')}</h2>
                <TrafficTab data={cockpit.data} isLoading={cockpit.isLoading} sync={gaSyncProps} />
              </div>
            </div>
            <div className="space-y-2">
              <h2 className="text-sm font-medium">{t('page.sitePageDetail.tabs.backlinks')}</h2>
              <BacklinksTab data={cockpit.data} isLoading={cockpit.isLoading} />
            </div>
          </div>
        )}

        {tab === 'meta' && (
          <MetaTab
            snapshot={latest}
            reference={reference}
            syncBusy={refSyncBusy}
            onSync={onSyncReference}
          />
        )}

        {tab === 'images' && (
          <ImagesTab
            summary={latest?.imagesSummary ?? null}
            images={latest?.images ?? null}
            emptyLabel={t('page.sitePageDetail.noSnapshot')}
          />
        )}

        {tab === 'links' && (
          <LinksTab
            summary={latest?.linksSummary ?? null}
            links={latest?.links ?? null}
            emptyLabel={t('page.sitePageDetail.noSnapshot')}
          />
        )}

        {tab === 'headings' && (
          <HeadingsTab
            summary={latest?.headingsSummary ?? null}
            headings={latest?.headings ?? null}
            emptyLabel={t('page.sitePageDetail.noSnapshot')}
          />
        )}

        {tab === 'content' && (
          <ContentTab
            sitePageId={data.id}
            textDocument={data.textDocument}
            snapshot={latest}
            reference={reference}
            syncBusy={refSyncBusy}
            onSync={onSyncReference}
          />
        )}

        {tab === 'keywords' && <KeywordsTab data={data} />}

        {tab === 'documents' && <DocumentsTab data={data} />}

        {tab === 'search' && (
          <SearchTab data={cockpit.data} isLoading={cockpit.isLoading} sync={gscSyncProps} />
        )}

        {tab === 'traffic' && (
          <TrafficTab data={cockpit.data} isLoading={cockpit.isLoading} sync={gaSyncProps} />
        )}

        {tab === 'backlinks' && <BacklinksTab data={cockpit.data} isLoading={cockpit.isLoading} />}

        {tab === 'history' && (
          <div className="space-y-3">
            {(snapshots.data?.items ?? []).map((snapshot, index, list) => {
              const prev = list[index + 1]
              const diffs = prev
                ? [
                    snapshot.title !== prev.title && 'title',
                    snapshot.metaDescription !== prev.metaDescription && 'description',
                    snapshot.h1 !== prev.h1 && 'h1',
                    snapshot.canonical !== prev.canonical && 'canonical',
                    snapshot.metaRobots !== prev.metaRobots && 'robots',
                    snapshot.xRobotsTag !== prev.xRobotsTag && 'xRobots',
                    snapshot.textHash !== prev.textHash && 'text',
                    snapshot.httpStatus !== prev.httpStatus && 'http',
                    JSON.stringify(snapshot.linksSummary) !== JSON.stringify(prev.linksSummary) && 'links',
                    JSON.stringify(snapshot.imagesSummary) !== JSON.stringify(prev.imagesSummary) && 'images',
                    JSON.stringify(snapshot.headingsSummary) !== JSON.stringify(prev.headingsSummary) && 'headings',
                  ].filter(Boolean) as string[]
                : []
              return (
                <div key={snapshot.id} className="rounded-sm border p-4 text-sm">
                  <div className="mb-2 flex flex-wrap gap-3 text-muted-foreground">
                    <span>{new Date(snapshot.fetchedAt).toLocaleString()}</span>
                    <span>HTTP {snapshot.httpStatus ?? '—'}</span>
                    {snapshot.errorMessage && <span className="text-destructive">{snapshot.errorMessage}</span>}
                  </div>
                  {diffs.length > 0
                    ? (
                        <div className="mb-2 flex flex-wrap gap-1">
                          {diffs.map(field => (
                            <Badge key={field} variant="secondary">
                              {t('page.sitePageDetail.diffChanged', { field })}
                            </Badge>
                          ))}
                        </div>
                      )
                    : prev
                      ? (
                          <div className="mb-2">
                            <Badge variant="outline">{t('page.sitePageDetail.diffSame')}</Badge>
                          </div>
                        )
                      : null}
                  <div className="grid gap-1">
                    <div><span className="text-muted-foreground">Title:</span> {snapshot.title || '—'}</div>
                    <div><span className="text-muted-foreground">Description:</span> {snapshot.metaDescription || '—'}</div>
                    <div><span className="text-muted-foreground">H1:</span> {snapshot.h1 || '—'}</div>
                    <div><span className="text-muted-foreground">Canonical:</span> {snapshot.canonical || '—'}</div>
                    <div className="truncate"><span className="text-muted-foreground">Hash:</span> {snapshot.textHash || '—'}</div>
                  </div>
                </div>
              )
            })}
            {!snapshots.isLoading && (snapshots.data?.items.length ?? 0) === 0 && (
              <p className="text-sm text-muted-foreground">{t('page.sitePageDetail.noSnapshot')}</p>
            )}
          </div>
        )}
      </div>
    </>
  )
}

function MatchBadge({ match }: { match: boolean | null | undefined }) {
  const { t } = useTranslation()
  if (match === true) {
    return <Badge variant="secondary">{t('page.sitePageDetail.reference.match')}</Badge>
  }
  if (match === false) {
    return <Badge variant="destructive">{t('page.sitePageDetail.reference.mismatch')}</Badge>
  }
  return <Badge variant="outline">{t('page.sitePageDetail.reference.unknown')}</Badge>
}

function ReferenceSyncBar({
  syncBusy,
  onSync,
  syncedAt,
  error,
}: {
  syncBusy: boolean
  onSync: () => void
  syncedAt: string | null | undefined
  error: string | null | undefined
}) {
  const { t } = useTranslation()
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-sm border p-3">
      <PermissionGate permission="site-page.audit">
        <Button type="button" size="sm" variant="outline" disabled={syncBusy} onClick={onSync}>
          {syncBusy
            ? <Loader2 className="size-4 animate-spin" />
            : <RefreshCw className="size-4" />}
          {t('page.sitePageDetail.reference.sync')}
        </Button>
      </PermissionGate>
      <p className="text-xs text-muted-foreground">{t('page.sitePageDetail.reference.syncHint')}</p>
      {syncedAt && (
        <span className="text-xs text-muted-foreground">
          {t('page.sitePageDetail.reference.lastSynced')}
          {': '}
          {new Date(syncedAt).toLocaleString()}
        </span>
      )}
      {error && <span className="text-xs text-destructive">{error}</span>}
    </div>
  )
}

function CompareRow({
  label,
  expected,
  live,
  match,
  mono,
}: {
  label: string
  expected: string | null | undefined
  live: string | null | undefined
  match: boolean | null | undefined
  mono?: boolean
}) {
  const { t } = useTranslation()
  return (
    <div className="rounded-sm border p-4">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
        <MatchBadge match={match} />
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <div>
          <div className="mb-1 text-xs text-muted-foreground">{t('page.sitePageDetail.reference.expected')}</div>
          <div className={mono ? 'break-all font-mono text-xs' : 'text-sm whitespace-pre-wrap break-words'}>
            {expected || '—'}
          </div>
        </div>
        <div>
          <div className="mb-1 text-xs text-muted-foreground">{t('page.sitePageDetail.reference.live')}</div>
          <div className={mono ? 'break-all font-mono text-xs' : 'text-sm whitespace-pre-wrap break-words'}>
            {live || '—'}
          </div>
        </div>
      </div>
    </div>
  )
}

function MetaTab({
  snapshot,
  reference,
  syncBusy,
  onSync,
}: {
  snapshot: SitePageSnapshotDTO | null
  reference: SitePageReferenceDTO | null
  syncBusy: boolean
  onSync: () => void
}) {
  const { t } = useTranslation()

  return (
    <div className="grid gap-4">
      <ReferenceSyncBar
        syncBusy={syncBusy}
        onSync={onSync}
        syncedAt={reference?.metaSyncedAt}
        error={reference?.metaError
          ? `${t('page.sitePageDetail.reference.metaError')}: ${reference.metaError}`
          : null}
      />
      {!snapshot && !reference && (
        <p className="text-sm text-muted-foreground">{t('page.sitePageDetail.noSnapshot')}</p>
      )}
      {snapshot || reference
        ? (
            <>
              <CompareRow
                label="Title"
                expected={reference?.expectedTitle}
                live={snapshot?.title}
                match={reference?.titleMatch}
              />
              <CompareRow
                label="Meta description"
                expected={reference?.expectedMetaDescription}
                live={snapshot?.metaDescription}
                match={reference?.descriptionMatch}
              />
              <CompareRow
                label="H1"
                expected={reference?.expectedH1}
                live={snapshot?.h1}
                match={reference?.h1Match}
              />
            </>
          )
        : null}
      {snapshot && (
        <>
          <InfoCard label={t('page.sitePageDetail.meta.robots')} value={snapshot.metaRobots || '—'} />
          <InfoCard label={t('page.sitePageDetail.meta.xRobots')} value={snapshot.xRobotsTag || '—'} />
          <InfoCard label={t('page.sitePageDetail.meta.canonical')} value={snapshot.canonical || '—'} />
          <HreflangList items={snapshot.hreflang} />
        </>
      )}
    </div>
  )
}

function ContentTab({
  sitePageId,
  textDocument,
  snapshot,
  reference,
  syncBusy,
  onSync,
}: {
  sitePageId: string
  textDocument: SitePageLinkedTextDocument | null
  snapshot: SitePageSnapshotDTO | null
  reference: SitePageReferenceDTO | null
  syncBusy: boolean
  onSync: () => void
}) {
  const { t } = useTranslation()
  const studioHref = `/text-editor?sitePageId=${sitePageId}`
  const hasDoc = Boolean(textDocument)
  const hasDrive = Boolean(textDocument?.driveUrl)
  const hasReference = Boolean(reference?.referenceTextExcerpt || reference?.referenceTextHash)

  let studioStatusKey = 'page.sitePageDetail.content.noDocument'
  if (hasDrive && hasReference) studioStatusKey = 'page.sitePageDetail.content.hasReference'
  else if (hasDrive) studioStatusKey = 'page.sitePageDetail.content.hasDrive'
  else if (hasDoc) studioStatusKey = 'page.sitePageDetail.content.hasDocument'

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-sm border p-3">
        <div className="min-w-0 space-y-1">
          <div className="text-sm font-medium">{t('page.sitePageDetail.content.studioTitle')}</div>
          <p className="text-xs text-muted-foreground">
            {t(studioStatusKey)}
            {textDocument
              ? ` · ${textDocument.title} · ${t(`page.textStudio.status.${textDocument.status}`)}`
              : null}
          </p>
          {reference?.textSyncedAt && (
            <p className="text-xs text-muted-foreground">
              {t('page.sitePageDetail.reference.lastSynced')}
              {': '}
              {new Date(reference.textSyncedAt).toLocaleString()}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <PermissionGate permission={['text.check', 'other.admin']}>
            <Button variant="outline" size="sm" render={<Link to={studioHref} />}>
              <FilePenLine className="h-3.5 w-3.5" />
              {hasDoc
                ? t('page.sitePageDetail.content.openStudio')
                : t('page.sitePageDetail.content.createStudio')}
            </Button>
          </PermissionGate>
          {textDocument?.driveUrl && (
            <Button
              variant="ghost"
              size="sm"
              render={<a href={textDocument.driveUrl} target="_blank" rel="noreferrer" />}
            >
              <ExternalLink className="h-3.5 w-3.5" />
              {t('page.sitePageDetail.content.openDoc')}
            </Button>
          )}
        </div>
      </div>

      <ReferenceSyncBar
        syncBusy={syncBusy}
        onSync={onSync}
        syncedAt={reference?.textSyncedAt}
        error={reference?.textError
          ? `${t('page.sitePageDetail.reference.textError')}: ${reference.textError}`
          : null}
      />
      {!snapshot && !reference && !textDocument && (
        <p className="text-sm text-muted-foreground">{t('page.sitePageDetail.reference.noReference')}</p>
      )}
      <p className="text-xs text-muted-foreground">{t('page.sitePageDetail.reference.coverageHint')}</p>
      <div className="rounded-sm border p-4">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <div className="text-xs uppercase tracking-wide text-muted-foreground">
            {t('page.sitePageDetail.reference.coverage')}
          </div>
          <MatchBadge match={reference?.textMatch} />
          {reference?.textCoveragePct != null && (
            <Badge variant="outline">
              {t('page.sitePageDetail.reference.coveragePct', { pct: reference.textCoveragePct })}
            </Badge>
          )}
        </div>
      </div>
      <CompareRow
        label={t('page.sitePageDetail.reference.hashScoped')}
        expected={reference?.referenceTextHash}
        live={snapshot?.textHash}
        match={reference?.textHashMatch}
        mono
      />
      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded-sm border p-4">
          <div className="mb-2 text-sm font-medium">
            {t('page.sitePageDetail.reference.expected')}
            {' · '}
            {t('page.sitePageDetail.textExcerpt')}
          </div>
          <pre className="whitespace-pre-wrap break-words text-sm text-muted-foreground">
            {reference?.referenceTextExcerpt || '—'}
          </pre>
        </div>
        <div className="rounded-sm border p-4">
          <div className="mb-2 text-sm font-medium">
            {t('page.sitePageDetail.reference.live')}
            {' · '}
            {t('page.sitePageDetail.textExcerpt')}
          </div>
          <pre className="whitespace-pre-wrap break-words text-sm text-muted-foreground">
            {snapshot?.textExcerpt || '—'}
          </pre>
        </div>
      </div>
    </div>
  )
}

function HreflangList({ items }: { items: SitePageHreflang[] | null }) {
  const { t } = useTranslation()
  return (
    <div className="rounded-sm border p-4">
      <div className="mb-3 text-xs uppercase tracking-wide text-muted-foreground">
        {t('page.sitePageDetail.meta.hreflang')}
      </div>
      {!items || items.length === 0
        ? <p className="text-sm text-muted-foreground">—</p>
        : (
            <div className="overflow-hidden rounded-sm border">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-left">
                  <tr>
                    <th className="px-3 py-2 font-medium">{t('page.sitePageDetail.meta.hreflangLang')}</th>
                    <th className="px-3 py-2 font-medium">URL</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map(item => (
                    <tr key={`${item.lang}-${item.href}`} className="border-t">
                      <td className="px-3 py-2 font-mono text-xs">{item.lang}</td>
                      <td className="px-3 py-2">
                        <a href={item.href} target="_blank" rel="noreferrer" className="break-all text-primary hover:underline">
                          {item.href}
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
    </div>
  )
}

function ImagesTab({
  summary,
  images,
  emptyLabel,
}: {
  summary: SitePageImagesSummary | null
  images: SitePageImage[] | null
  emptyLabel: string
}) {
  const { t } = useTranslation()
  if (!summary && !images) {
    return <p className="text-sm text-muted-foreground">{emptyLabel}</p>
  }

  return (
    <div className="space-y-4">
      {summary && (
        <div className="grid gap-3 sm:grid-cols-3">
          <Stat label={t('page.sitePageDetail.images.total')} value={summary.total} />
          <Stat label={t('page.sitePageDetail.images.withAlt')} value={summary.withAlt} />
          <Stat label={t('page.sitePageDetail.images.withoutAlt')} value={summary.withoutAlt} />
        </div>
      )}
      <div className="overflow-hidden rounded-sm border">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-left">
            <tr>
              <th className="px-3 py-2 font-medium">{t('page.sitePageDetail.images.src')}</th>
              <th className="px-3 py-2 font-medium">ALT</th>
              <th className="px-3 py-2 font-medium">{t('page.sitePageDetail.images.size')}</th>
              <th className="px-3 py-2 font-medium">{t('page.sitePageDetail.images.weight')}</th>
            </tr>
          </thead>
          <tbody>
            {(images ?? []).map(image => (
              <tr key={image.src} className="border-t align-top">
                <td className="px-3 py-2">
                  <a href={image.src} target="_blank" rel="noreferrer" className="break-all text-primary hover:underline">
                    {image.src}
                  </a>
                </td>
                <td className="px-3 py-2">
                  {image.hasAlt
                    ? <span>{image.alt}</span>
                    : <Badge variant="outline">{t('page.sitePageDetail.images.missingAlt')}</Badge>}
                </td>
                <td className="px-3 py-2 text-muted-foreground">
                  {image.width != null || image.height != null
                    ? `${image.width ?? '—'}×${image.height ?? '—'}`
                    : '—'}
                </td>
                <td className="px-3 py-2 text-muted-foreground">
                  {image.bytes != null ? formatKb(image.bytes) : '—'}
                </td>
              </tr>
            ))}
            {(images ?? []).length === 0 && (
              <tr>
                <td colSpan={4} className="px-3 py-6 text-center text-muted-foreground">
                  {t('table.noResults')}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function LinksTab({
  summary,
  links,
  emptyLabel,
}: {
  summary: SitePageLinksSummary | null
  links: SitePageOutgoingLink[] | null
  emptyLabel: string
}) {
  const { t } = useTranslation()
  if (!summary && !links) {
    return <p className="text-sm text-muted-foreground">{emptyLabel}</p>
  }

  return (
    <div className="space-y-4">
      {summary && (
        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <Stat label={t('page.sitePageDetail.links.total')} value={summary.total} />
          <Stat label={t('page.sitePageDetail.links.internal')} value={summary.internal} />
          <Stat label={t('page.sitePageDetail.links.external')} value={summary.external} />
          <Stat label={t('page.sitePageDetail.links.dofollow')} value={summary.dofollow} />
          <Stat label={t('page.sitePageDetail.links.nofollow')} value={summary.nofollow} />
          <Stat label={t('page.sitePageDetail.links.duplicate')} value={summary.duplicate} />
        </div>
      )}
      <div className="overflow-hidden rounded-sm border">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-left">
            <tr>
              <th className="px-3 py-2 font-medium">{t('page.sitePageDetail.links.anchor')}</th>
              <th className="px-3 py-2 font-medium">URL</th>
              <th className="px-3 py-2 font-medium">{t('page.sitePageDetail.links.type')}</th>
              <th className="px-3 py-2 font-medium">Rel</th>
            </tr>
          </thead>
          <tbody>
            {(links ?? []).map((link, index) => (
              <tr key={`${link.href}-${index}`} className="border-t align-top">
                <td className="px-3 py-2">{link.anchor || '—'}</td>
                <td className="px-3 py-2">
                  <a href={link.href} target="_blank" rel="noreferrer" className="break-all text-primary hover:underline">
                    {link.href}
                  </a>
                </td>
                <td className="px-3 py-2">
                  <div className="flex flex-wrap gap-1">
                    <Badge variant="secondary">
                      {t(`page.sitePageDetail.links.${link.type}`)}
                    </Badge>
                    <Badge variant={link.isDofollow ? 'secondary' : 'outline'}>
                      {link.isDofollow
                        ? t('page.sitePageDetail.links.dofollow')
                        : t('page.sitePageDetail.links.nofollow')}
                    </Badge>
                    {link.isDuplicate && (
                      <Badge variant="outline">{t('page.sitePageDetail.links.duplicate')}</Badge>
                    )}
                  </div>
                </td>
                <td className="px-3 py-2 font-mono text-xs text-muted-foreground">
                  {link.rel.length > 0 ? link.rel.join(' ') : '—'}
                </td>
              </tr>
            ))}
            {(links ?? []).length === 0 && (
              <tr>
                <td colSpan={4} className="px-3 py-6 text-center text-muted-foreground">
                  {t('table.noResults')}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function HeadingsTab({
  summary,
  headings,
  emptyLabel,
}: {
  summary: SitePageHeadingsSummary | null
  headings: SitePageHeading[] | null
  emptyLabel: string
}) {
  const { t } = useTranslation()
  if (!summary && !headings) {
    return <p className="text-sm text-muted-foreground">{emptyLabel}</p>
  }

  const levels = (['h1', 'h2', 'h3', 'h4', 'h5', 'h6'] as const)

  return (
    <div className="space-y-4">
      {summary && (
        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {levels.map(level => (
            <Stat key={level} label={level.toUpperCase()} value={summary[level]} />
          ))}
        </div>
      )}
      <div className="rounded-sm border p-4">
        <div className="mb-3 text-xs uppercase tracking-wide text-muted-foreground">
          {t('page.sitePageDetail.headings.structure')}
        </div>
        {(headings ?? []).length === 0
          ? <p className="text-sm text-muted-foreground">—</p>
          : (
              <ol className="space-y-2">
                {(headings ?? []).map((heading, index) => (
                  <li
                    key={`${heading.level}-${index}`}
                    className="flex gap-3 text-sm"
                    style={{ paddingLeft: `${(heading.level - 1) * 12}px` }}
                  >
                    <Badge variant="outline" className="shrink-0 font-mono">
                      H{heading.level}
                    </Badge>
                    <span className="break-words">{heading.text || '—'}</span>
                  </li>
                ))}
              </ol>
            )}
      </div>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-sm border px-3 py-2">
      <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="text-lg font-semibold tabular-nums">{value}</div>
    </div>
  )
}

function InfoCard({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="rounded-sm border p-4">
      <div className="mb-1 text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className={mono ? 'break-all font-mono text-xs' : 'break-words text-sm'}>{value}</div>
    </div>
  )
}

function formatKb(bytes: number): string {
  return `${(bytes / 1024).toFixed(1)} KB`
}
