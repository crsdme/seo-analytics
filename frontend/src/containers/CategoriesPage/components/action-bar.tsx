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
import { useCategoriesPage } from '../context'
import { CategoryForm } from './form'

export function ActionBar() {
  const { t } = useTranslation()
  const { isModalOpen, isEdit, isSubmitting, openModal, closeModal } = useCategoriesPage()

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t('page.categories.title')}</h1>
        <p className="text-muted-foreground">{t('page.categories.description')}</p>
      </div>
      <PermissionGate permission={['link-category.create', 'link-category.edit']}>
        <Sheet
          open={isModalOpen}
          onOpenChange={(open) => {
            if (!open) closeModal()
          }}
        >
          <PermissionGate permission="link-category.create">
            <Button onClick={() => openModal()} disabled={isSubmitting}>
              <Plus />
              {t('page.categories.create')}
            </Button>
          </PermissionGate>
          <SheetContent className="w-full overflow-y-auto sm:max-w-xl" side="right">
            <SheetHeader>
              <SheetTitle>
                {isEdit
                  ? t('page.categories.form.editTitle')
                  : t('page.categories.form.createTitle')}
              </SheetTitle>
              <SheetDescription>
                {isEdit
                  ? t('page.categories.form.editDescription')
                  : t('page.categories.form.createDescription')}
              </SheetDescription>
            </SheetHeader>
            <CategoryForm />
          </SheetContent>
        </Sheet>
      </PermissionGate>
    </div>
  )
}
