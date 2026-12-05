import { Plus } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { PermissionGate } from '@/components'
import {
  Button,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui'
import { useProjectsPage } from '../context'
import { ProjectForm } from './form'

export function ActionBar() {
  const { t } = useTranslation()
  const { isModalOpen, isEdit, isSubmitting, openModal, closeModal } = useProjectsPage()

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t('page.projects.title')}</h1>
        <p className="text-muted-foreground">{t('page.projects.description')}</p>
      </div>
      <PermissionGate permission={['project.create', 'project.edit']}>
        <Sheet
          open={isModalOpen}
          onOpenChange={(open) => {
            if (!open) closeModal()
          }}
        >
          <PermissionGate permission="project.create">
            <Button onClick={() => openModal()} disabled={isSubmitting}>
              <Plus />
              {t('page.projects.create')}
            </Button>
          </PermissionGate>
          <SheetContent className="w-full overflow-y-auto sm:max-w-xl" side="right">
            <SheetHeader>
              <SheetTitle>
                {isEdit ? t('page.projects.form.editTitle') : t('page.projects.form.createTitle')}
              </SheetTitle>
              <SheetDescription>
                {isEdit
                  ? t('page.projects.form.editDescription')
                  : t('page.projects.form.createDescription')}
              </SheetDescription>
            </SheetHeader>
            <ProjectForm />
          </SheetContent>
        </Sheet>
      </PermissionGate>
    </div>
  )
}
