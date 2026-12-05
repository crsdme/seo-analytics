import type { GaOverviewResponse, PaginatedMeta } from '@seo/shared'
import { FileSearch, RefreshCw } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { SetupCallout, TablePagination } from '@/components'
import { Input } from '@/components/ui'

type SortKey = 'sessions' | 'totalUsers' | 'engagedSessions' | 'engagementRate'

export function PagesTable({
  pages,
  pagesMeta,
  search,
  sort,
  hasPagesForPeriod,
  syncBusy,
  periodLabel,
  onSearchChange,
  onSortChange,
  onPageChange,
  onSyncPeriod,
}: {
  pages: GaOverviewResponse['pages']
  pagesMeta: PaginatedMeta
  search: string
  sort: string
  hasPagesForPeriod: boolean
  syncBusy: boolean
  periodLabel: string
  onSearchChange: (value: string) => void
  onSortChange: (sort: string) => void
  onPageChange: (page: number, limit: number) => void
  onSyncPeriod: () => void
}) {
  const { t } = useTranslation()
  const active = parseSort(sort)

  function toggle(key: SortKey) {
    if (active.key === key) {
      onSortChange(`${key}:${active.desc ? 'asc' : 'desc'}`)
      return
    }
    onSortChange(`${key}:desc`)
  }

  if (!hasPagesForPeriod) {
    return (
      <SetupCallout
        title={t('page.analytics.pagesNeedSync')}
        description={t('page.analytics.pagesNeedSyncHint', { period: periodLabel })}
        actionLabel={t('page.analytics.syncForPeriod', { period: periodLabel })}
        onAction={onSyncPeriod}
        actionDisabled={syncBusy}
        actionPending={syncBusy}
        icon={<RefreshCw className="size-5" />}
      />
    )
  }

  return (
    <div className="space-y-3">
      <Input
        value={search}
        onChange={e => onSearchChange(e.target.value)}
        placeholder={t('page.analytics.searchPages')}
        className="max-w-sm"
      />

      {pages.length === 0
        ? (
            <SetupCallout title={t('page.analytics.emptyPages')} icon={<FileSearch className="size-5" />} />
          )
        : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-muted-foreground">
                    <th className="py-2 pr-3 font-medium">{t('page.analytics.columns.page')}</th>
                    <SortTh
                      label={t('page.analytics.kpi.sessions')}
                      active={active.key === 'sessions'}
                      desc={active.desc}
                      onClick={() => toggle('sessions')}
                    />
                    <SortTh
                      label={t('page.analytics.kpi.totalUsers')}
                      active={active.key === 'totalUsers'}
                      desc={active.desc}
                      onClick={() => toggle('totalUsers')}
                    />
                    <SortTh
                      label={t('page.analytics.kpi.engagedSessions')}
                      active={active.key === 'engagedSessions'}
                      desc={active.desc}
                      onClick={() => toggle('engagedSessions')}
                    />
                    <SortTh
                      label={t('page.analytics.kpi.engagementRate')}
                      active={active.key === 'engagementRate'}
                      desc={active.desc}
                      onClick={() => toggle('engagementRate')}
                    />
                  </tr>
                </thead>
                <tbody>
                  {pages.map(row => (
                    <tr key={row.pagePath} className="border-b border-border/60">
                      <td className="max-w-[360px] truncate py-2 pr-3" title={row.pagePath}>
                        {row.pagePath}
                      </td>
                      <td className="py-2 pr-3 tabular-nums">{row.sessions}</td>
                      <td className="py-2 pr-3 tabular-nums">{row.totalUsers}</td>
                      <td className="py-2 pr-3 tabular-nums">{row.engagedSessions}</td>
                      <td className="py-2 tabular-nums">
                        {(row.engagementRate * 100).toFixed(1)}
                        %
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

      <TablePagination
        pagination={{ current: pagesMeta.page, pageSize: pagesMeta.limit }}
        totalPages={pagesMeta.totalPages}
        totalCount={pagesMeta.total}
        changePagination={({ current, pageSize }) => onPageChange(current, pageSize)}
      />
    </div>
  )
}

function parseSort(sort: string): { key: SortKey; desc: boolean } {
  const [key, dir] = sort.split(':')
  const allowed: SortKey[] = ['sessions', 'totalUsers', 'engagedSessions', 'engagementRate']
  if (!allowed.includes(key as SortKey)) return { key: 'sessions', desc: true }
  return { key: key as SortKey, desc: dir !== 'asc' }
}

function SortTh({
  label,
  active,
  desc,
  onClick,
}: {
  label: string
  active: boolean
  desc: boolean
  onClick: () => void
}) {
  return (
    <th className="py-2 pr-3 font-medium">
      <button
        type="button"
        onClick={onClick}
        className={`hover:text-foreground ${active ? 'text-foreground' : ''}`}
      >
        {label}
        {active ? (desc ? ' ↓' : ' ↑') : ''}
      </button>
    </th>
  )
}
