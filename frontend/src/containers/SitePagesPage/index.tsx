import { Helmet } from 'react-helmet-async'
import { useTranslation } from 'react-i18next'

import { ActionBar } from './components/action-bar'
import { DataTable } from './components/data-table'
import { SitePagesPageProvider } from './context'

export function SitePagesPage() {
  const { t } = useTranslation()

  return (
    <>
      <Helmet>
        <title>{t('page.sitePages.title')}</title>
      </Helmet>
      <SitePagesPageProvider>
        <ActionBar />
        <DataTable />
      </SitePagesPageProvider>
    </>
  )
}
