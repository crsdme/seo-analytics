import type { GscOverviewResponse, PaginatedMeta } from '@seo/shared'
import { FileSearch, RefreshCw } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { SetupCallout, TablePagination } from '@/components'
import { Input } from '@/components/ui'

type SortKey = 'clicks' | 'impressions' | 'ctr' | 'position'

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
  pages: GscOverviewResponse['pages']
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
    onSortChange(`${key}:${key === 'position' ? 'asc' : 'desc'}`)
  }

  if (!hasPagesForPeriod) {
    return (
      <SetupCallout
        title={t('page.gsc.pagesNeedSync')}
        description={t('page.gsc.pagesNeedSyncHint', { period: periodLabel })}
        actionLabel={t('page.gsc.syncForPeriod', { period: periodLabel })}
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
        placeholder={t('page.gsc.searchPages')}
        className="max-w-sm"
      />

      {pages.length === 0
        ? (
            <SetupCallout title={t('page.gsc.emptyPages')} icon={<FileSearch className="size-5" />} />
          )
        : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-muted-foreground">
                    <th className="py-2 pr-3 font-medium">{t('page.gsc.columns.page')}</th>
                    <SortTh
                      label={t('page.gsc.kpi.clicks')}
                      active={active.key === 'clicks'}
                      desc={active.desc}
                      onClick={() => toggle('clicks')}
                    />
                    <SortTh
                      label={t('page.gsc.kpi.impressions')}
                      active={active.key === 'impressions'}
                      desc={active.desc}
                      onClick={() => toggle('impressions')}
                    />
                    <SortTh
                      label={t('page.gsc.kpi.ctr')}
                      active={active.key === 'ctr'}
                      desc={active.desc}
                      onClick={() => toggle('ctr')}
                    />
                    <SortTh
                      label={t('page.gsc.kpi.position')}
                      active={active.key === 'position'}
                      desc={active.desc}
                      onClick={() => toggle('position')}
                    />
                  </tr>
                </thead>
                <tbody>
                  {pages.map(row => (
                    <tr key={row.pageUrl} className="border-b border-border/60">
                      <td className="max-w-[360px] truncate py-2 pr-3" title={row.pageUrl}>
                        <a
                          href={row.pageUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="underline-offset-4 hover:underline"
                        >
                          {row.pageUrl}
                        </a>
                      </td>
                      <td className="py-2 pr-3 tabular-nums">{row.clicks}</td>
                      <td className="py-2 pr-3 tabular-nums">{row.impressions}</td>
                      <td className="py-2 pr-3 tabular-nums">
                        {(row.ctr * 100).toFixed(2)}
                        %
                      </td>
                      <td className="py-2 tabular-nums">{row.position.toFixed(1)}</td>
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
  const allowed: SortKey[] = ['clicks', 'impressions', 'ctr', 'position']
  if (!allowed.includes(key as SortKey)) return { key: 'clicks', desc: true }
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
