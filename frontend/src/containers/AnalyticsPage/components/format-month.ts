import { isGaMonthPeriod, type GaPeriod } from '@seo/shared'

export function formatGaMonthLabel(monthKey: string, locale: string) {
  const [year, month] = monthKey.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, 1))
  return new Intl.DateTimeFormat(locale, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date)
}

export function formatGaPeriodLabel(
  period: GaPeriod,
  locale: string,
  t: (key: 'page.analytics.period.7d' | 'page.analytics.period.28d' | 'page.analytics.period.3m' | 'page.analytics.period.12m') => string,
) {
  if (isGaMonthPeriod(period)) return formatGaMonthLabel(period, locale)
  if (period === '7d') return t('page.analytics.period.7d')
  if (period === '28d') return t('page.analytics.period.28d')
  if (period === '3m') return t('page.analytics.period.3m')
  return t('page.analytics.period.12m')
}
