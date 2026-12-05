import { Helmet } from 'react-helmet-async'
import { useTranslation } from 'react-i18next'

import { ActionBar } from './components/action-bar'
import { DataTable } from './components/data-table'

export function AuditLogsPage() {
  const { t } = useTranslation()

  return (
    <>
      <Helmet>
        <title>{t('page.auditLogs.title')}</title>
      </Helmet>
      <ActionBar />
      <DataTable />
    </>
  )
}
