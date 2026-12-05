import { Helmet } from 'react-helmet-async'
import { useTranslation } from 'react-i18next'

import { ActionBar } from './components/action-bar'
import { DataTable } from './components/data-table'
import { PageGroupsPageProvider } from './context'

export function PageGroupsPage() {
  const { t } = useTranslation()

  return (
    <>
      <Helmet>
        <title>{t('page.pageGroups.title')}</title>
      </Helmet>
      <PageGroupsPageProvider>
        <ActionBar />
        <DataTable />
      </PageGroupsPageProvider>
    </>
  )
}
