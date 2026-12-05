import { Helmet } from 'react-helmet-async'
import { useTranslation } from 'react-i18next'

import { ActionBar } from './components/action-bar'
import { DataTable } from './components/data-table'
import { CategoriesPageProvider } from './context'

export function CategoriesPage() {
  const { t } = useTranslation()

  return (
    <>
      <Helmet>
        <title>{t('page.categories.title')}</title>
      </Helmet>
      <CategoriesPageProvider>
        <ActionBar />
        <DataTable />
      </CategoriesPageProvider>
    </>
  )
}
