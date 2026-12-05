import { useTranslation } from 'react-i18next'

export function ActionBar() {
  const { t } = useTranslation()

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t('page.auditLogs.title')}</h1>
        <p className="text-muted-foreground">{t('page.auditLogs.description')}</p>
      </div>
    </div>
  )
}
