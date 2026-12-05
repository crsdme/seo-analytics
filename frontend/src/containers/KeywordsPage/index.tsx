import { Helmet } from 'react-helmet-async'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router-dom'

import { useActiveProject } from '@/contexts/ActiveProjectContext'
import { ActionBar } from './components/action-bar'
import { DataTable } from './components/data-table'
import { KeywordsPageProvider } from './context'

export function KeywordsPage() {
  const { t } = useTranslation()
  const [params] = useSearchParams()
  const { projectId } = useActiveProject()

  return (
    <>
      <Helmet>
        <title>{t('page.keywords.title')}</title>
      </Helmet>
      <KeywordsPageProvider>
        <ActionBar
          exportFilters={{
            projectId,
            search: params.get('search') || undefined,
            segmentId: params.get('segmentId') || undefined,
            withoutSegment: params.get('withoutSegment') === 'true' ? true : undefined,
            locale: params.get('locale') || undefined,
            unattached: params.get('unattached') === 'true' ? true : undefined,
          }}
        />
        <DataTable />
      </KeywordsPageProvider>
    </>
  )
}
