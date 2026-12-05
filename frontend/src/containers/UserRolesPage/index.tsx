import { Helmet } from 'react-helmet-async'
import { useTranslation } from 'react-i18next'

import { ActionBar } from './components/action-bar'
import { DataTable } from './components/data-table'
import { UserRolesPageProvider } from './context'

export function UserRolesPage() {
  const { t } = useTranslation()

  return (
    <>
      <Helmet>
        <title>{t('page.userRoles.title')}</title>
      </Helmet>
      <UserRolesPageProvider>
        <ActionBar />
        <DataTable />
      </UserRolesPageProvider>
    </>
  )
}
