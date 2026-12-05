import { Download, FileSpreadsheet, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import {
  downloadKeywordsTemplate,
  useImportKeywords,
  useImportKeywordsSheet,
} from '@/api/hooks/keyword'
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
  const importFile = useImportKeywords()
  const importSheet = useImportKeywordsSheet()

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
      await downloadKeywordsTemplate()
      toast.success(t('page.keywords.import.templateDownloaded'))
    }
    catch {
      toast.error(t('toast.error'))
    }
  }

  async function onImportSelectedFile() {
    if (!selectedFile) {
      toast.error(t('page.keywords.import.needFile'))
      return
    }
    try {
      const result = await importFile.mutateAsync({
        projectId,
        file: selectedFile,
      })
      toast.success(t('page.keywords.import.done', {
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
      toast.error(t('page.keywords.import.needSheetUrl'))
      return
    }
    try {
      const result = await importSheet.mutateAsync({
        projectId,
        spreadsheetUrl: spreadsheetUrl.trim(),
        range: sheetRange.trim(),
      })
      toast.success(t('page.keywords.import.done', {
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
            {step === 'choose' && t('page.keywords.import.title')}
            {step === 'file' && t('page.keywords.importCsv')}
            {step === 'sheet' && t('page.keywords.importSheet')}
          </DialogTitle>
          <DialogDescription>
            {step === 'choose' && t('page.keywords.import.chooseHint')}
            {step === 'file' && t('page.keywords.import.csvHint')}
            {step === 'sheet' && t('page.keywords.import.sheetHint')}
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
                <span className="block text-sm font-medium">{t('page.keywords.importCsv')}</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  {t('page.keywords.import.csvShort')}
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
                <span className="block text-sm font-medium">{t('page.keywords.importSheet')}</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  {t('page.keywords.import.sheetShort')}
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
                  {t('page.keywords.import.downloadTemplate')}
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
                    {selectedFile ? selectedFile.name : t('page.keywords.import.pickFile')}
                  </span>
                </Button>
              </div>
            )}

            {step === 'sheet' && (
              <>
                <Field>
                  <FieldLabel>{t('page.keywords.import.sheetUrl')}</FieldLabel>
                  <Input
                    value={spreadsheetUrl}
                    onChange={e => setSpreadsheetUrl(e.target.value)}
                    placeholder="https://docs.google.com/spreadsheets/d/…"
                  />
                </Field>
                <Field>
                  <FieldLabel>{t('page.keywords.import.range')}</FieldLabel>
                  <Input
                    value={sheetRange}
                    onChange={e => setSheetRange(e.target.value)}
                    placeholder={t('page.keywords.import.rangePlaceholder')}
                  />
                </Field>
              </>
            )}
          </div>
        )}

        <DialogFooter>
          {step !== 'choose' && (
            <Button variant="outline" onClick={() => setStep('choose')} disabled={pending}>
              {t('page.keywords.import.back')}
            </Button>
          )}
          {step === 'file' && (
            <Button onClick={() => void onImportSelectedFile()} disabled={pending || !selectedFile}>
              {t('page.keywords.import.submit')}
            </Button>
          )}
          {step === 'sheet' && (
            <Button
              onClick={() => void onImportSheet()}
              disabled={pending || !spreadsheetUrl.trim()}
            >
              {t('page.keywords.import.submit')}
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
