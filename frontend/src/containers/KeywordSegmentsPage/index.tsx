import { Helmet } from 'react-helmet-async'
import { useTranslation } from 'react-i18next'

import { ActionBar } from './components/action-bar'
import { DataTable } from './components/data-table'
import { KeywordSegmentsPageProvider } from './context'

export function KeywordSegmentsPage() {
  const { t } = useTranslation()

  return (
    <>
      <Helmet>
        <title>{t('page.keywordSegments.title')}</title>
      </Helmet>
      <KeywordSegmentsPageProvider>
        <ActionBar />
        <DataTable />
      </KeywordSegmentsPageProvider>
    </>
  )
}
