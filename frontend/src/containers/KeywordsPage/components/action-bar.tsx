import { Download, Plus, Upload } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { downloadKeywordsWorkbook } from '@/api/hooks/keyword'
import { PermissionGate } from '@/components'
import {
  Button,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui'
import { useKeywordsPage } from '../context'
import { AttachSheet } from './attach-sheet'
import { KeywordForm } from './form'
import { ImportDialog } from './import-dialog'

export function ActionBar({
  exportFilters,
}: {
  exportFilters?: {
    projectId?: string
    search?: string
    segmentId?: string
    withoutSegment?: boolean
    locale?: string
    unattached?: boolean
  }
}) {
  const { t } = useTranslation()
  const {
    isModalOpen,
    isAttachOpen,
    isEdit,
    isSubmitting,
    openModal,
    closeModal,
    closeAttach,
  } = useKeywordsPage()
  const [importOpen, setImportOpen] = useState(false)

  async function onExport() {
    try {
      await downloadKeywordsWorkbook(exportFilters)
      toast.success(t('page.keywords.exportDone'))
    }
    catch {
      toast.error(t('toast.error'))
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t('page.keywords.title')}</h1>
          <p className="text-muted-foreground">{t('page.keywords.description')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <PermissionGate permission="keyword.get">
            <Button variant="outline" onClick={() => void onExport()} disabled={isSubmitting}>
              <Download />
              {t('page.keywords.export')}
            </Button>
          </PermissionGate>
          <PermissionGate permission="keyword.create">
            <Button variant="outline" onClick={() => setImportOpen(true)} disabled={isSubmitting}>
              <Upload />
              {t('page.keywords.importAction')}
            </Button>
          </PermissionGate>
          <PermissionGate permission={['keyword.create', 'keyword.edit']}>
            <Sheet
              open={isModalOpen}
              onOpenChange={(open) => {
                if (!open) closeModal()
              }}
            >
              <PermissionGate permission="keyword.create">
                <Button onClick={() => openModal()} disabled={isSubmitting}>
                  <Plus />
                  {t('page.keywords.create')}
                </Button>
              </PermissionGate>
              <SheetContent className="w-full overflow-y-auto sm:max-w-xl" side="right">
                <SheetHeader>
                  <SheetTitle>
                    {isEdit
                      ? t('page.keywords.form.editTitle')
                      : t('page.keywords.form.createTitle')}
                  </SheetTitle>
                  <SheetDescription>
                    {isEdit
                      ? t('page.keywords.form.editDescription')
                      : t('page.keywords.form.createDescription')}
                  </SheetDescription>
                </SheetHeader>
                <KeywordForm />
              </SheetContent>
            </Sheet>
          </PermissionGate>
        </div>
      </div>

      <Sheet
        open={isAttachOpen}
        onOpenChange={(open) => {
          if (!open) closeAttach()
        }}
      >
        <SheetContent className="w-full overflow-y-auto sm:max-w-xl" side="right">
          <SheetHeader>
            <SheetTitle>{t('page.keywords.attachTitle')}</SheetTitle>
            <SheetDescription>{t('page.keywords.attachDescription')}</SheetDescription>
          </SheetHeader>
          <AttachSheet />
        </SheetContent>
      </Sheet>

      <ImportDialog open={importOpen} onOpenChange={setImportOpen} />
    </>
  )
}
