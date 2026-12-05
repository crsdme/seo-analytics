import type {
  SitePageCockpitResponse,
  SitePageDetailDTO,
  SitePageKeywordCheck,
} from '@seo/shared'
import { CheckCircle2, CircleDashed, Link2, Search, BarChart3, KeyRound } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { Badge, Skeleton } from '@/components/ui'

type HealthTone = 'ok' | 'warn' | 'muted'

function toneClass(tone: HealthTone) {
  if (tone === 'ok') return 'border-emerald-500/30 bg-emerald-500/5 text-emerald-700 dark:text-emerald-400'
  if (tone === 'warn') return 'border-amber-500/30 bg-amber-500/5 text-amber-700 dark:text-amber-400'
  return 'border-border bg-muted/30 text-muted-foreground'
}

function HealthChip({
  icon,
  label,
  value,
  tone,
}: {
  icon: ReactNode
  label: string
  value: string
  tone: HealthTone
}) {
  return (
    <div className={`flex min-w-[140px] flex-1 items-start gap-2 rounded-sm border px-3 py-2 ${toneClass(tone)}`}>
      <div className="mt-0.5 shrink-0">{icon}</div>
      <div className="min-w-0">
        <div className="text-[11px] uppercase tracking-wide opacity-80">{label}</div>
        <div className="truncate text-sm font-medium">{value}</div>
      </div>
    </div>
  )
}

export function HealthStrip({
  page,
  cockpit,
  isLoading,
}: {
  page: SitePageDetailDTO
  cockpit: SitePageCockpitResponse | undefined
  isLoading: boolean
}) {
  const { t } = useTranslation()

  if (isLoading && !cockpit) {
    return <Skeleton className="h-16 w-full" />
  }

  const latest = page.latestSnapshot
  const http = latest?.httpStatus
  const auditTone: HealthTone = !latest
    ? 'warn'
    : http != null && http >= 200 && http < 400
      ? 'ok'
      : 'warn'
  const auditValue = !latest
    ? t('page.sitePageDetail.health.auditNone')
    : http != null
      ? t('page.sitePageDetail.health.auditHttp', { status: http })
      : t('page.sitePageDetail.health.auditOk')

  const search = cockpit?.search
  const searchTone: HealthTone = !search?.hasProperty
    ? 'muted'
    : search.metrics
      ? 'ok'
      : 'warn'
  const searchValue = !search?.hasProperty
    ? t('page.sitePageDetail.health.unbound')
    : search.metrics
      ? t('page.sitePageDetail.health.gscMatched')
      : t('page.sitePageDetail.health.noMetrics')

  const traffic = cockpit?.traffic
  const trafficTone: HealthTone = !traffic?.hasProperty
    ? 'muted'
    : traffic.metrics
      ? 'ok'
      : 'warn'
  const trafficValue = !traffic?.hasProperty
    ? t('page.sitePageDetail.health.unbound')
    : traffic.metrics
      ? t('page.sitePageDetail.health.gaMatched')
      : t('page.sitePageDetail.health.noMetrics')

  const backlinkCount = cockpit?.backlinks.total ?? 0
  const backlinkTone: HealthTone = backlinkCount > 0 ? 'ok' : 'muted'
  const backlinkValue = t('page.sitePageDetail.health.backlinks', { count: backlinkCount })

  const checks = page.keywordChecks
  const keywordTone: HealthTone = page.keywords.length === 0
    ? 'muted'
    : checks.some(c => c.inTitle || c.inH1 || c.inBody)
      ? 'ok'
      : 'warn'
  const present = checks.filter(c => c.inTitle || c.inH1 || c.inBody).length
  const keywordValue = page.keywords.length === 0
    ? t('page.sitePageDetail.health.keywordsNone')
    : t('page.sitePageDetail.health.keywordsPresent', {
        present,
        total: page.keywords.length,
      })

  return (
    <div className="flex flex-wrap gap-2">
      <HealthChip
        icon={auditTone === 'ok' ? <CheckCircle2 className="h-4 w-4" /> : <CircleDashed className="h-4 w-4" />}
        label={t('page.sitePageDetail.health.audit')}
        value={auditValue}
        tone={auditTone}
      />
      <HealthChip
        icon={<Search className="h-4 w-4" />}
        label={t('page.sitePageDetail.tabs.search')}
        value={searchValue}
        tone={searchTone}
      />
      <HealthChip
        icon={<BarChart3 className="h-4 w-4" />}
        label={t('page.sitePageDetail.tabs.traffic')}
        value={trafficValue}
        tone={trafficTone}
      />
      <HealthChip
        icon={<Link2 className="h-4 w-4" />}
        label={t('page.sitePageDetail.tabs.backlinks')}
        value={backlinkValue}
        tone={backlinkTone}
      />
      <HealthChip
        icon={<KeyRound className="h-4 w-4" />}
        label={t('page.sitePageDetail.tabs.keywords')}
        value={keywordValue}
        tone={keywordTone}
      />
    </div>
  )
}

export function KeywordPresenceOverview({
  checks,
  onOpenKeywords,
}: {
  checks: SitePageKeywordCheck[]
  onOpenKeywords: () => void
}) {
  const { t } = useTranslation()

  if (checks.length === 0) {
    return (
      <div className="rounded-sm border border-dashed p-4 text-sm text-muted-foreground">
        {t('page.sitePageDetail.health.keywordsNone')}
        {' · '}
        <button type="button" className="text-primary hover:underline" onClick={onOpenKeywords}>
          {t('page.sitePageDetail.tabs.keywords')}
        </button>
      </div>
    )
  }

  const preview = checks.slice(0, 8)

  return (
    <div className="space-y-3">
      <div className="overflow-hidden rounded-sm border">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-left">
            <tr>
              <th className="px-3 py-2 font-medium">{t('page.sitePageDetail.keyword')}</th>
              <th className="px-3 py-2 font-medium">Title</th>
              <th className="px-3 py-2 font-medium">H1</th>
              <th className="px-3 py-2 font-medium">Body</th>
            </tr>
          </thead>
          <tbody>
            {preview.map(check => (
              <tr key={check.keywordId} className="border-t">
                <td className="px-3 py-2">{check.phrase}</td>
                <td className="px-3 py-2">
                  <PresenceMark ok={check.inTitle} />
                </td>
                <td className="px-3 py-2">
                  <PresenceMark ok={check.inH1} />
                </td>
                <td className="px-3 py-2">
                  <PresenceMark ok={check.inBody} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {checks.length > preview.length && (
        <button type="button" className="text-sm text-primary hover:underline" onClick={onOpenKeywords}>
          {t('page.sitePageDetail.health.keywordsMore', { count: checks.length - preview.length })}
        </button>
      )}
    </div>
  )
}

function PresenceMark({ ok }: { ok: boolean }) {
  return ok
    ? <Badge variant="secondary">✓</Badge>
    : <span className="text-muted-foreground">—</span>
}
