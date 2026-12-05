import { Helmet } from 'react-helmet-async'
import { useTranslation } from 'react-i18next'

import { ActionBar } from './components/action-bar'
import { ProjectCards } from './components/project-cards'
import { ProjectsPageProvider } from './context'

export function ProjectsPage() {
  const { t } = useTranslation()

  return (
    <>
      <Helmet>
        <title>{t('page.projects.title')}</title>
      </Helmet>
      <ProjectsPageProvider>
        <ActionBar />
        <ProjectCards />
      </ProjectsPageProvider>
    </>
  )
}
