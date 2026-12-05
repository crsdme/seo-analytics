import {
  isGscMonthPeriod,
  isGscPeriod,
  listRecentGscMonths,
  type GscPeriod,
} from '@seo/shared'
import { RefreshCw } from 'lucide-react'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

import { PermissionGate } from '@/components'
import {
  Button,
  Select,
  SelectContent,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from '@/components/ui'
import { formatGscMonthLabel } from './format-month'

const COMPARE_NONE = '__compare_none__'

export function ActionBar({
  projectId,
  period,
  comparePeriod,
  syncPending,
  syncBusy,
  onPeriodChange,
  onComparePeriodChange,
  onSync,
}: {
  projectId?: string
  period: GscPeriod
  comparePeriod?: GscPeriod
  syncPending: boolean
  syncBusy: boolean
  onPeriodChange: (period: GscPeriod) => void
  onComparePeriodChange: (period: GscPeriod | undefined) => void
  onSync: () => void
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
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t('page.gsc.title')}</h1>
        <p className="text-muted-foreground">{t('page.gsc.description')}</p>
      </div>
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

        <PermissionGate permission="link.check">
          <Button
            onClick={onSync}
            disabled={!projectId || syncPending || syncBusy}
          >
            <RefreshCw className={syncPending || syncBusy ? 'animate-spin' : undefined} />
            {syncBusy ? t('page.gsc.syncInProgress') : t('page.gsc.sync')}
          </Button>
        </PermissionGate>
      </div>
    </div>
  )
}
