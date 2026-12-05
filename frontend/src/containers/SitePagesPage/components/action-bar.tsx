import { Plus, Upload } from 'lucide-react'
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
import { useSitePagesPage } from '../context'
import { SitePageForm } from './form'
import { ImportDialog } from './import-dialog'

export function ActionBar() {
  const { t } = useTranslation()
  const {
    isModalOpen,
    isEdit,
    isImportOpen,
    isSubmitting,
    openModal,
    closeModal,
    openImport,
    closeImport,
  } = useSitePagesPage()

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t('page.sitePages.title')}</h1>
        <p className="text-muted-foreground">{t('page.sitePages.description')}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <PermissionGate permission="site-page.create">
          <Button variant="outline" onClick={openImport} disabled={isSubmitting}>
            <Upload />
            {t('page.sitePages.importAction')}
          </Button>
        </PermissionGate>
        <PermissionGate permission={['site-page.create', 'site-page.edit']}>
          <Sheet
            open={isModalOpen}
            onOpenChange={(open) => {
              if (!open) closeModal()
            }}
          >
            <PermissionGate permission="site-page.create">
              <Button onClick={() => openModal()} disabled={isSubmitting}>
                <Plus />
                {t('page.sitePages.create')}
              </Button>
            </PermissionGate>
            <SheetContent className="w-full overflow-y-auto sm:max-w-xl" side="right">
              <SheetHeader>
                <SheetTitle>
                  {isEdit
                    ? t('page.sitePages.form.editTitle')
                    : t('page.sitePages.form.createTitle')}
                </SheetTitle>
                <SheetDescription>
                  {isEdit
                    ? t('page.sitePages.form.editDescription')
                    : t('page.sitePages.form.createDescription')}
                </SheetDescription>
              </SheetHeader>
              <SitePageForm />
            </SheetContent>
          </Sheet>
        </PermissionGate>
      </div>
      <ImportDialog
        open={isImportOpen}
        onOpenChange={(open) => {
          if (open) openImport()
          else closeImport()
        }}
      />
    </div>
  )
}
