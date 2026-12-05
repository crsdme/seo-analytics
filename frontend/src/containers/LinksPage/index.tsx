import type { LinkStatus } from '@seo/shared'
import { Helmet } from 'react-helmet-async'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router-dom'

import { useActiveProject } from '@/contexts/ActiveProjectContext'
import { ActionBar } from './components/action-bar'
import { DataTable } from './components/data-table'
import { LinksPageProvider } from './context'

export function LinksPage() {
  const { t } = useTranslation()
  const [params] = useSearchParams()
  const { projectId } = useActiveProject()
  const status = params.get('status') as LinkStatus | null

  return (
    <>
      <Helmet>
        <title>{t('page.links.title')}</title>
      </Helmet>
      <LinksPageProvider>
        <ActionBar
          exportFilters={{
            projectId,
            categoryId: params.get('categoryId') || undefined,
            status: status || undefined,
            search: params.get('search') || undefined,
          }}
        />
        <DataTable />
      </LinksPageProvider>
    </>
  )
}
