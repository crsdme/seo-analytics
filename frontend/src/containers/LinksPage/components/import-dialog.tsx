import { Download, FileSpreadsheet, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { downloadLinksTemplate, useImportLinks, useImportLinksSheet } from '@/api/hooks/link'
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldLabel,
  Input,
} from '@/components/ui'
import { useActiveProject } from '@/contexts/ActiveProjectContext'

type ImportStep = 'choose' | 'file' | 'sheet'

export function ImportDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { t } = useTranslation()
  const fileRef = useRef<HTMLInputElement>(null)
  const [step, setStep] = useState<ImportStep>('choose')
  const [spreadsheetUrl, setSpreadsheetUrl] = useState('')
  const [sheetRange, setSheetRange] = useState('')
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const { projectId } = useActiveProject()
  const importFile = useImportLinks()
  const importSheet = useImportLinksSheet()

  const pending = importFile.isPending || importSheet.isPending

  function resetAndClose(next = false) {
    if (!next) {
      setStep('choose')
      setSpreadsheetUrl('')
      setSheetRange('')
      setSelectedFile(null)
      if (fileRef.current) fileRef.current.value = ''
    }
    onOpenChange(next)
  }

  async function onDownloadTemplate() {
    try {
      await downloadLinksTemplate()
      toast.success(t('page.links.import.templateDownloaded'))
    }
    catch {
      toast.error(t('toast.error'))
    }
  }

  async function onImportSelectedFile() {
    if (!selectedFile) {
      toast.error(t('page.links.import.needFile'))
      return
    }
    try {
      const result = await importFile.mutateAsync({
        projectId,
        file: selectedFile,
      })
      toast.success(t('page.links.import.done', {
        created: result.created,
        updated: result.updated,
        skipped: result.skipped,
      }))
      resetAndClose(false)
    }
    catch (err) {
      toast.error(err instanceof Error ? err.message : t('toast.error'))
    }
  }

  async function onImportSheet() {
    if (!spreadsheetUrl.trim()) {
      toast.error(t('page.links.import.needSheetUrl'))
      return
    }
    try {
      const result = await importSheet.mutateAsync({
        projectId,
        spreadsheetUrl: spreadsheetUrl.trim(),
        range: sheetRange.trim(),
      })
      toast.success(t('page.links.import.done', {
        created: result.created,
        updated: result.updated,
        skipped: result.skipped,
      }))
      resetAndClose(false)
    }
    catch (err) {
      toast.error(err instanceof Error ? err.message : t('toast.error'))
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) resetAndClose(false)
        else onOpenChange(true)
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {step === 'choose' && t('page.links.import.title')}
            {step === 'file' && t('page.links.importCsv')}
            {step === 'sheet' && t('page.links.importSheet')}
          </DialogTitle>
          <DialogDescription>
            {step === 'choose' && t('page.links.import.chooseHint')}
            {step === 'file' && t('page.links.import.csvHint')}
            {step === 'sheet' && t('page.links.import.sheetHint')}
          </DialogDescription>
        </DialogHeader>

        {step === 'choose' && (
          <div className="grid gap-2">
            <button
              type="button"
              className="flex w-full items-start gap-3 rounded-md border px-3 py-3 text-left transition-colors hover:bg-muted/50"
              onClick={() => setStep('file')}
            >
              <Upload className="mt-0.5 size-4 shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium">{t('page.links.importCsv')}</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  {t('page.links.import.csvShort')}
                </span>
              </span>
            </button>
            <button
              type="button"
              className="flex w-full items-start gap-3 rounded-md border px-3 py-3 text-left transition-colors hover:bg-muted/50"
              onClick={() => setStep('sheet')}
            >
              <FileSpreadsheet className="mt-0.5 size-4 shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium">{t('page.links.importSheet')}</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  {t('page.links.import.sheetShort')}
                </span>
              </span>
            </button>
          </div>
        )}

        {(step === 'file' || step === 'sheet') && (
          <div className="grid gap-3">
            {step === 'file' && (
              <div className="grid gap-2">
                <Button variant="outline" onClick={() => void onDownloadTemplate()} disabled={pending}>
                  <Download />
                  {t('page.links.import.downloadTemplate')}
                </Button>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".csv,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                  className="hidden"
                  onChange={(e) => {
                    setSelectedFile(e.target.files?.[0] ?? null)
                  }}
                />
                <Button
                  variant="outline"
                  disabled={pending}
                  onClick={() => fileRef.current?.click()}
                >
                  <Upload />
                  <span className="truncate">
                    {selectedFile ? selectedFile.name : t('page.links.import.pickFile')}
                  </span>
                </Button>
              </div>
            )}

            {step === 'sheet' && (
              <>
                <Field>
                  <FieldLabel>{t('page.links.import.sheetUrl')}</FieldLabel>
                  <Input
                    value={spreadsheetUrl}
                    onChange={e => setSpreadsheetUrl(e.target.value)}
                    placeholder="https://docs.google.com/spreadsheets/d/…"
                  />
                </Field>
                <Field>
                  <FieldLabel>{t('page.links.import.range')}</FieldLabel>
                  <Input
                    value={sheetRange}
                    onChange={e => setSheetRange(e.target.value)}
                    placeholder={t('page.links.import.rangePlaceholder')}
                  />
                </Field>
              </>
            )}
          </div>
        )}

        <DialogFooter>
          {step !== 'choose' && (
            <Button variant="outline" onClick={() => setStep('choose')} disabled={pending}>
              {t('page.links.import.back')}
            </Button>
          )}
          {step === 'file' && (
            <Button onClick={() => void onImportSelectedFile()} disabled={pending || !selectedFile}>
              {t('page.links.import.submit')}
            </Button>
          )}
          {step === 'sheet' && (
            <Button
              onClick={() => void onImportSheet()}
              disabled={pending || !spreadsheetUrl.trim()}
            >
              {t('page.links.import.submit')}
            </Button>
          )}
          {step === 'choose' && (
            <Button variant="outline" onClick={() => resetAndClose(false)}>
              {t('form.cancel')}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
