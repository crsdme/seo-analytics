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
import { usePageGroupsPage } from '../context'
import { PageGroupForm } from './form'

export function ActionBar() {
  const { t } = useTranslation()
  const { isModalOpen, isEdit, isSubmitting, openModal, closeModal } = usePageGroupsPage()

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t('page.pageGroups.title')}</h1>
        <p className="text-muted-foreground">{t('page.pageGroups.description')}</p>
      </div>
      <PermissionGate permission={['page-group.create', 'page-group.edit']}>
        <Sheet
          open={isModalOpen}
          onOpenChange={(open) => {
            if (!open) closeModal()
          }}
        >
          <PermissionGate permission="page-group.create">
            <Button onClick={() => openModal()} disabled={isSubmitting}>
              <Plus />
              {t('page.pageGroups.create')}
            </Button>
          </PermissionGate>
          <SheetContent className="w-full overflow-y-auto sm:max-w-xl" side="right">
            <SheetHeader>
              <SheetTitle>
                {isEdit
                  ? t('page.pageGroups.form.editTitle')
                  : t('page.pageGroups.form.createTitle')}
              </SheetTitle>
              <SheetDescription>
                {isEdit
                  ? t('page.pageGroups.form.editDescription')
                  : t('page.pageGroups.form.createDescription')}
              </SheetDescription>
            </SheetHeader>
            <PageGroupForm />
          </SheetContent>
        </Sheet>
      </PermissionGate>
    </div>
  )
}
