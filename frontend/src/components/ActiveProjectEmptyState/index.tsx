import { FolderKanban } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { SetupCallout } from '@/components/SetupCallout'

export function ActiveProjectEmptyState({ hint }: { hint?: string }) {
  const { t } = useTranslation()
  return (
    <SetupCallout
      title={t('activeProject.emptyTitle')}
      description={hint ?? t('activeProject.emptyHint')}
      actionLabel={t('activeProject.emptyAction')}
      actionTo="/projects"
      icon={<FolderKanban className="size-5" />}
    />
  )
}
