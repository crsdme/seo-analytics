import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { toApiError } from '@/api/errors'
import {
  useImportSitePageUrls,
  useImportSitemap,
  useSitemapImportJob,
} from '@/api/hooks/site-page'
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

function parseUrlLines(raw: string): string[] {
  return [...new Set(
    raw
      .split(/[\n,\s]+/)
      .map(v => v.trim())
      .filter(Boolean),
  )]
}

export function ImportDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { t } = useTranslation()
  const { projectId } = useActiveProject()
  const importSitemap = useImportSitemap()
  const importUrls = useImportSitePageUrls()

  const [mode, setMode] = useState<'sitemap' | 'urls'>('sitemap')
  const [sitemapUrl, setSitemapUrl] = useState('')
  const [urlsText, setUrlsText] = useState('')
  const [jobId, setJobId] = useState<string | undefined>()

  const jobQuery = useSitemapImportJob(jobId, Boolean(jobId) && open)

  useEffect(() => {
    if (!open) {
      setJobId(undefined)
      setSitemapUrl('')
      setUrlsText('')
    }
  }, [open])

  useEffect(() => {
    const job = jobQuery.data
    if (!job) return
    if (job.status === 'done') {
      toast.success(t('page.sitePages.importDone', {
        imported: job.importedCount,
        total: job.totalCount,
      }))
      setJobId(undefined)
      onOpenChange(false)
    }
    if (job.status === 'error') {
      toast.error(job.errorMessage || t('toast.error'))
      setJobId(undefined)
    }
  }, [jobQuery.data, onOpenChange, t])

  async function onImportSitemap() {
    if (!projectId) return
    try {
      const job = await importSitemap.mutateAsync({
        projectId,
        sitemapUrl: sitemapUrl.trim() || undefined,
      })
      setJobId(job.id)
      toast.success(t('page.sitePages.importQueued'))
    }
    catch (err) {
      toast.error(toApiError(err).message || t('toast.error'))
    }
  }

  async function onImportUrls() {
    if (!projectId) return
    const urls = parseUrlLines(urlsText)
    if (urls.length === 0) {
      toast.error(t('page.sitePages.importEmptyUrls'))
      return
    }
    try {
      const result = await importUrls.mutateAsync({ projectId, urls })
      toast.success(t('page.sitePages.importUrlsDone', {
        imported: result.imported,
        skipped: result.skipped,
      }))
      onOpenChange(false)
    }
    catch (err) {
      toast.error(toApiError(err).message || t('toast.error'))
    }
  }

  const busy = importSitemap.isPending || importUrls.isPending || Boolean(jobId)

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !busy) onOpenChange(false)
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t('page.sitePages.importTitle')}</DialogTitle>
          <DialogDescription>{t('page.sitePages.importDescription')}</DialogDescription>
        </DialogHeader>

        <div className="grid gap-4">

          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              variant={mode === 'sitemap' ? 'default' : 'outline'}
              onClick={() => setMode('sitemap')}
            >
              {t('page.sitePages.importSitemapTab')}
            </Button>
            <Button
              type="button"
              size="sm"
              variant={mode === 'urls' ? 'default' : 'outline'}
              onClick={() => setMode('urls')}
            >
              {t('page.sitePages.importUrlsTab')}
            </Button>
          </div>

          {mode === 'sitemap'
            ? (
                <Field>
                  <FieldLabel>{t('page.sitePages.sitemapUrl')}</FieldLabel>
                  <Input
                    value={sitemapUrl}
                    onChange={e => setSitemapUrl(e.target.value)}
                    placeholder="https://example.com/sitemap.xml"
                  />
                  <p className="text-xs text-muted-foreground">{t('page.sitePages.sitemapHint')}</p>
                  {jobQuery.data && (
                    <p className="text-sm text-muted-foreground">
                      {t('page.sitePages.importProgress', {
                        status: jobQuery.data.status,
                        done: jobQuery.data.doneCount,
                        total: jobQuery.data.totalCount,
                      })}
                    </p>
                  )}
                </Field>
              )
            : (
                <Field>
                  <FieldLabel>{t('page.sitePages.urlsLabel')}</FieldLabel>
                  <textarea
                    className="min-h-40 w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm outline-none focus-visible:border-ring"
                    value={urlsText}
                    onChange={e => setUrlsText(e.target.value)}
                    placeholder={'https://example.com/\nhttps://example.com/about'}
                  />
                </Field>
              )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
            {t('form.cancel')}
          </Button>
          {mode === 'sitemap'
            ? (
                <Button onClick={() => void onImportSitemap()} disabled={!projectId || busy}>
                  {t('page.sitePages.importSitemap')}
                </Button>
              )
            : (
                <Button onClick={() => void onImportUrls()} disabled={!projectId || busy}>
                  {t('page.sitePages.importUrls')}
                </Button>
              )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
