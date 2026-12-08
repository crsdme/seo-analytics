import type { GoalProgressItem } from '@seo/shared'
import { ExternalLink } from 'lucide-react'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

import { Badge } from '@/components/ui'
import { comparePageGoalMetrics, formatGoalNumber } from '@/utils/lib/goal-format'
import { cn } from '@/utils/lib/utils'

function statusDotClass(status: GoalProgressItem['status']) {
  switch (status) {
    case 'achieved':
      return 'bg-emerald-500'
    case 'at_risk':
      return 'bg-amber-500'
    case 'missed':
      return 'bg-destructive'
    default:
      return 'bg-muted-foreground/40'
  }
}

function barClass(status: GoalProgressItem['status']) {
  switch (status) {
    case 'achieved':
      return 'bg-emerald-600/80 dark:bg-emerald-400/80'
    case 'at_risk':
      return 'bg-amber-600/80 dark:bg-amber-400/80'
    case 'missed':
      return 'bg-destructive/80'
    default:
      return 'bg-foreground/55'
  }
}

type PageGroup = {
  sitePageId: string
  path: string
  url: string | null
  goals: GoalProgressItem[]
}

export function PageGoalsSection({ items }: { items: GoalProgressItem[] }) {
  const { t } = useTranslation()

  const groups = useMemo(() => {
    const map = new Map<string, PageGroup>()
    for (const item of items) {
      if (item.scopeType !== 'site_page' || !item.scopeId) continue
      const existing = map.get(item.scopeId)
      if (existing) {
        existing.goals.push(item)
        continue
      }
      map.set(item.scopeId, {
        sitePageId: item.scopeId,
        path: item.pagePath || item.pageUrl || item.scopeId,
        url: item.pageUrl ?? null,
        goals: [item],
      })
    }
    return [...map.values()]
      .map(group => ({
        ...group,
        goals: [...group.goals].sort((a, b) => comparePageGoalMetrics(a.metric, b.metric)),
      }))
      .sort((a, b) => a.path.localeCompare(b.path))
  }, [items])

  if (groups.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">{t('page.overview.emptyPageGoals')}</p>
    )
  }

  return (
    <div className="overflow-hidden rounded-sm border border-border/80">
      <div className="divide-y divide-border/70">
        {groups.map((group) => {
          const worst = group.goals.some(g => g.status === 'missed' || g.status === 'at_risk')
            ? 'warn'
            : group.goals.every(g => g.status === 'achieved')
              ? 'ok'
              : 'mixed'

          return (
            <div key={group.sitePageId} className="px-3.5 py-3">
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <Link
                    to={`/site-pages/${group.sitePageId}`}
                    className="truncate text-sm font-medium text-foreground hover:underline"
                    title={group.url ?? group.path}
                  >
                    {group.path}
                  </Link>
                  <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                    <span
                      className={cn(
                        'inline-block size-1.5 rounded-full',
                        worst === 'ok'
                          ? 'bg-emerald-500'
                          : worst === 'warn'
                            ? 'bg-amber-500'
                            : 'bg-muted-foreground/40',
                      )}
                    />
                    {t('page.overview.pageGoalsCount', { count: group.goals.length })}
                  </div>
                </div>
                <ButtonLink sitePageId={group.sitePageId} />
              </div>

              <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {group.goals.map((goal) => {
                  const pct = Math.round(goal.ratio * 100)
                  const label = goal.title || t(`page.overview.metric.${goal.metric}`)
                  return (
                    <div
                      key={goal.id}
                      className="rounded-sm border border-border/60 bg-muted/15 px-2.5 py-2"
                    >
                      <div className="flex items-center gap-1.5">
                        <span className={cn('size-1.5 shrink-0 rounded-full', statusDotClass(goal.status))} />
                        <span className="truncate text-xs font-medium">{label}</span>
                        <Badge
                          variant="outline"
                          className="ml-auto h-5 shrink-0 px-1.5 text-[10px] font-normal text-muted-foreground"
                        >
                          {t(`page.overview.status.${goal.status}`)}
                        </Badge>
                      </div>
                      <div className="mt-1.5 flex items-baseline gap-1 tabular-nums">
                        <span className="text-sm font-semibold">
                          {formatGoalNumber(goal.current, goal.metric)}
                        </span>
                        <span className="text-[11px] text-muted-foreground">
                          / {formatGoalNumber(goal.targetValue, goal.metric)}
                        </span>
                        <span className="ml-auto text-[11px] text-muted-foreground">{pct}%</span>
                      </div>
                      <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-muted">
                        <div
                          className={cn('h-full rounded-full', barClass(goal.status))}
                          style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function ButtonLink({ sitePageId }: { sitePageId: string }) {
  const { t } = useTranslation()
  return (
    <Link
      to={`/site-pages/${sitePageId}`}
      className="inline-flex shrink-0 items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
    >
      {t('page.overview.openPage')}
      <ExternalLink className="size-3" />
    </Link>
  )
}
