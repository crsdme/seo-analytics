import { Download, Plus, Upload } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { downloadLinksWorkbook } from '@/api/hooks/link'
import { PermissionGate } from '@/components'
import {
  Button,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui'
import { useLinksPage } from '../context'
import { LinkForm } from './form'
import { ImportDialog } from './import-dialog'

export function ActionBar({
  exportFilters,
}: {
  exportFilters?: {
    projectId?: string
    categoryId?: string
    status?: import('@seo/shared').LinkStatus
    search?: string
  }
}) {
  const { t } = useTranslation()
  const { isModalOpen, isEdit, isSubmitting, openModal, closeModal } = useLinksPage()
  const [importOpen, setImportOpen] = useState(false)

  async function onExport() {
    try {
      await downloadLinksWorkbook(exportFilters)
      toast.success(t('page.links.exportDone'))
    }
    catch {
      toast.error(t('toast.error'))
    }
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t('page.links.title')}</h1>
        <p className="text-muted-foreground">{t('page.links.description')}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <PermissionGate permission="link.get">
          <Button variant="outline" onClick={() => void onExport()} disabled={isSubmitting}>
            <Download />
            {t('page.links.export')}
          </Button>
        </PermissionGate>
        <PermissionGate permission="link.create">
          <Button variant="outline" onClick={() => setImportOpen(true)} disabled={isSubmitting}>
            <Upload />
            {t('page.links.importAction')}
          </Button>
        </PermissionGate>
        <PermissionGate permission={['link.create', 'link.edit']}>
          <Sheet
            open={isModalOpen}
            onOpenChange={(open) => {
              if (!open) closeModal()
            }}
          >
            <PermissionGate permission="link.create">
              <Button onClick={() => openModal()} disabled={isSubmitting}>
                <Plus />
                {t('page.links.create')}
              </Button>
            </PermissionGate>
            <SheetContent className="w-full overflow-y-auto sm:max-w-xl" side="right">
              <SheetHeader>
                <SheetTitle>
                  {isEdit ? t('page.links.form.editTitle') : t('page.links.form.createTitle')}
                </SheetTitle>
                <SheetDescription>
                  {isEdit
                    ? t('page.links.form.editDescription')
                    : t('page.links.form.createDescription')}
                </SheetDescription>
              </SheetHeader>
              <LinkForm />
            </SheetContent>
          </Sheet>
        </PermissionGate>
      </div>

      <ImportDialog open={importOpen} onOpenChange={setImportOpen} />
    </div>
  )
}
