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
import { useLanguagesPage } from '../context'
import { LanguageForm } from './form'

export function ActionBar() {
  const { t } = useTranslation()
  const { isModalOpen, isEdit, isSubmitting, openModal, closeModal } = useLanguagesPage()

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t('page.languages.title')}</h1>
        <p className="text-muted-foreground">{t('page.languages.description')}</p>
      </div>
      <PermissionGate permission={['language.create', 'language.edit']}>
        <Sheet
          open={isModalOpen}
          onOpenChange={(open) => {
            if (!open) closeModal()
          }}
        >
          <PermissionGate permission="language.create">
            <Button onClick={() => openModal()} disabled={isSubmitting}>
              <Plus />
              {t('page.languages.create')}
            </Button>
          </PermissionGate>
          <SheetContent className="w-full overflow-y-auto sm:max-w-xl" side="right">
            <SheetHeader>
              <SheetTitle>
                {isEdit
                  ? t('page.languages.form.editTitle')
                  : t('page.languages.form.createTitle')}
              </SheetTitle>
              <SheetDescription>
                {isEdit
                  ? t('page.languages.form.editDescription')
                  : t('page.languages.form.createDescription')}
              </SheetDescription>
            </SheetHeader>
            <LanguageForm />
          </SheetContent>
        </Sheet>
      </PermissionGate>
    </div>
  )
}
