import { Helmet } from 'react-helmet-async'
import { useTranslation } from 'react-i18next'

import { ActionBar } from './components/action-bar'
import { DataTable } from './components/data-table'
import { UsersPageProvider } from './context'

export function UsersPage() {
  const { t } = useTranslation()

  return (
    <>
      <Helmet>
        <title>{t('page.users.title')}</title>
      </Helmet>
      <UsersPageProvider>
        <ActionBar />
        <DataTable />
      </UsersPageProvider>
    </>
  )
}
