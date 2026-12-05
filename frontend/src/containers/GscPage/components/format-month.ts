import { isGscMonthPeriod, type GscPeriod } from '@seo/shared'

export function formatGscMonthLabel(monthKey: string, locale: string) {
  const [year, month] = monthKey.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, 1))
  return new Intl.DateTimeFormat(locale, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date)
}

export function formatGscPeriodLabel(
  period: GscPeriod,
  locale: string,
  t: (key: 'page.gsc.period.7d' | 'page.gsc.period.28d' | 'page.gsc.period.3m' | 'page.gsc.period.12m') => string,
) {
  if (isGscMonthPeriod(period)) return formatGscMonthLabel(period, locale)
  if (period === '7d') return t('page.gsc.period.7d')
  if (period === '28d') return t('page.gsc.period.28d')
  if (period === '3m') return t('page.gsc.period.3m')
  return t('page.gsc.period.12m')
}
