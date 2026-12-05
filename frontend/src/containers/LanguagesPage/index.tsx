import { Helmet } from 'react-helmet-async'
import { useTranslation } from 'react-i18next'

import { ActionBar } from './components/action-bar'
import { DataTable } from './components/data-table'
import { LanguagesPageProvider } from './context'

export function LanguagesPage() {
  const { t } = useTranslation()

  return (
    <>
      <Helmet>
        <title>{t('page.languages.title')}</title>
      </Helmet>
      <LanguagesPageProvider>
        <ActionBar />
        <DataTable />
      </LanguagesPageProvider>
    </>
  )
}
