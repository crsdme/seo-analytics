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
import { useKeywordSegmentsPage } from '../context'
import { KeywordSegmentForm } from './form'

export function ActionBar() {
  const { t } = useTranslation()
  const { isModalOpen, isEdit, isSubmitting, openModal, closeModal } = useKeywordSegmentsPage()

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t('page.keywordSegments.title')}</h1>
        <p className="text-muted-foreground">{t('page.keywordSegments.description')}</p>
      </div>
      <PermissionGate permission={['keyword-segment.create', 'keyword-segment.edit']}>
        <Sheet
          open={isModalOpen}
          onOpenChange={(open) => {
            if (!open) closeModal()
          }}
        >
          <PermissionGate permission="keyword-segment.create">
            <Button onClick={() => openModal()} disabled={isSubmitting}>
              <Plus />
              {t('page.keywordSegments.create')}
            </Button>
          </PermissionGate>
          <SheetContent className="w-full overflow-y-auto sm:max-w-xl" side="right">
            <SheetHeader>
              <SheetTitle>
                {isEdit
                  ? t('page.keywordSegments.form.editTitle')
                  : t('page.keywordSegments.form.createTitle')}
              </SheetTitle>
              <SheetDescription>
                {isEdit
                  ? t('page.keywordSegments.form.editDescription')
                  : t('page.keywordSegments.form.createDescription')}
              </SheetDescription>
            </SheetHeader>
            <KeywordSegmentForm />
          </SheetContent>
        </Sheet>
      </PermissionGate>
    </div>
  )
}
