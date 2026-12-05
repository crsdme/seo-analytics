import { Check, ClipboardCopy, Loader2, ScanSearch } from 'lucide-react'
import { Helmet } from 'react-helmet-async'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import type { LinkDiscoverItemDTO, LinkDiscoverMatch, LinkDiscoverMatchKind } from '@seo/shared'

import { useCreateLinkDiscover, useLinkDiscover } from '@/api/hooks/link-discover'
import { PermissionGate } from '@/components'
import { Badge, Button } from '@/components/ui'

type ResultRow = {
  key: string
  sourceUrl: string
  itemStatus: LinkDiscoverItemDTO['status']
  errorMessage: string | null
  match: LinkDiscoverMatch | null
}

function parseUrls(text: string): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const part of text.split(/[\s,;]+/)) {
    const raw = part.trim()
    if (!raw) continue
    let url = raw
    if (!/^https?:\/\//i.test(url)) url = `https://${url}`
    try {
      const parsed = new URL(url)
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') continue
      if (seen.has(parsed.href)) continue
      seen.add(parsed.href)
      out.push(parsed.href)
    }
    catch {
      // skip invalid
    }
  }
  return out
}

function kindVariant(kind: LinkDiscoverMatchKind | null): 'default' | 'secondary' | 'outline' | 'destructive' {
  if (kind === 'link') return 'default'
  if (kind === 'swapped') return 'destructive'
  if (kind === 'mention') return 'secondary'
  return 'outline'
}

export function DiscoverPage() {
  const { t } = useTranslation()
  const [text, setText] = useState('')
  const [jobId, setJobId] = useState<string | undefined>()
  const [copied, setCopied] = useState(false)
  const createJob = useCreateLinkDiscover()
  const job = useLinkDiscover(jobId)

  const rows = useMemo<ResultRow[]>(() => {
    const items = job.data?.items ?? []
    const out: ResultRow[] = []
    for (const item of items) {
      if (item.matches.length === 0) {
        out.push({
          key: item.id,
          sourceUrl: item.sourceUrl,
          itemStatus: item.status,
          errorMessage: item.errorMessage,
          match: null,
        })
        continue
      }
      for (const [idx, match] of item.matches.entries()) {
        out.push({
          key: `${item.id}-${idx}`,
          sourceUrl: item.sourceUrl,
          itemStatus: item.status,
          errorMessage: item.errorMessage,
          match,
        })
      }
    }
    return out
  }, [job.data?.items])

  const csvRows = useMemo(
    () =>
      rows
        .filter(r => r.itemStatus === 'done' || r.itemStatus === 'error')
        .map(r => ({
          sourceUrl: r.sourceUrl,
          targetUrl: r.match?.suggestedTargetUrl ?? '',
          expectedAnchor: r.match?.expectedAnchor ?? '',
        })),
    [rows],
  )

  function toImportCsv(
    items: Array<{ sourceUrl: string; targetUrl: string; expectedAnchor: string }>,
  ): string {
    const escape = (v: string) => {
      if (/[",\n]/.test(v)) return `"${v.replace(/"/g, '""')}"`
      return v
    }
    const lines = items.map(r =>
      [r.sourceUrl, r.targetUrl, r.expectedAnchor].map(escape).join(','),
    )
    return ['sourceUrl,targetUrl,expectedAnchor', ...lines].join('\n')
  }

  async function onSubmit() {
    const urls = parseUrls(text)
    if (urls.length === 0) {
      toast.error(t('page.discover.needUrls'))
      return
    }
    try {
      const created = await createJob.mutateAsync({ urls })
      setJobId(created.id)
      toast.success(t('page.discover.started', { count: created.totalCount }))
    }
    catch {
      toast.error(t('toast.error'))
    }
  }

  async function onCopyCsv() {
    if (csvRows.length === 0) {
      toast.error(t('page.discover.nothingToCopy'))
      return
    }
    const csv = toImportCsv(csvRows)
    await navigator.clipboard.writeText(csv)
    setCopied(true)
    toast.success(t('page.discover.copied', { count: csvRows.length }))
    window.setTimeout(() => setCopied(false), 2000)
  }

  const progress = job.data
    ? Math.round((job.data.doneCount / Math.max(job.data.totalCount, 1)) * 100)
    : 0
  const running = createJob.isPending || (job.data != null && job.data.status !== 'done')

  return (
    <>
      <Helmet>
        <title>{t('page.discover.title')}</title>
      </Helmet>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t('page.discover.title')}</h1>
          <p className="text-muted-foreground">{t('page.discover.description')}</p>
        </div>

        <PermissionGate permission={['link.create', 'other.admin']}>
          <div className="space-y-3">
            <label className="text-sm font-medium" htmlFor="discover-urls">
              {t('page.discover.urlsLabel')}
            </label>
            <textarea
              id="discover-urls"
              value={text}
              onChange={e => setText(e.target.value)}
              rows={10}
              placeholder={t('page.discover.urlsPlaceholder')}
              className="w-full min-w-0 rounded-md border border-input bg-transparent px-3 py-2 font-mono text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            />
            <div className="flex flex-wrap items-center gap-2">
              <Button onClick={() => void onSubmit()} disabled={running}>
                {running ? <Loader2 className="animate-spin" /> : <ScanSearch />}
                {t('page.discover.submit')}
              </Button>
              <Button
                variant="outline"
                onClick={() => void onCopyCsv()}
                disabled={csvRows.length === 0}
              >
                {copied ? <Check /> : <ClipboardCopy />}
                {t('page.discover.copyCsv')}
              </Button>
              {job.data && (
                <span className="text-sm text-muted-foreground">
                  {t('page.discover.progress', {
                    done: job.data.doneCount,
                    total: job.data.totalCount,
                    pct: progress,
                  })}
                </span>
              )}
            </div>
          </div>
        </PermissionGate>

        {rows.length > 0 && (
          <div className="overflow-x-auto rounded-md border">
            <table className="w-full min-w-[880px] text-left text-sm">
              <thead className="border-b bg-muted/40 text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 font-medium">{t('page.discover.col.source')}</th>
                  <th className="px-3 py-2 font-medium">{t('page.discover.col.project')}</th>
                  <th className="px-3 py-2 font-medium">{t('page.discover.col.kind')}</th>
                  <th className="px-3 py-2 font-medium">{t('page.discover.col.anchor')}</th>
                  <th className="px-3 py-2 font-medium">{t('page.discover.col.target')}</th>
                  <th className="px-3 py-2 font-medium">{t('page.discover.col.found')}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const pending = row.itemStatus === 'pending' || row.itemStatus === 'running'
                  return (
                    <tr key={row.key} className="border-b last:border-0 align-top">
                      <td className="px-3 py-2">
                        <a
                          href={row.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="break-all text-primary underline-offset-2 hover:underline"
                        >
                          {row.sourceUrl}
                        </a>
                        {row.itemStatus === 'error' && row.errorMessage && (
                          <div className="mt-1 text-xs text-destructive">{row.errorMessage}</div>
                        )}
                        {pending && (
                          <div className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                            <Loader2 className="size-3 animate-spin" />
                            {t(`page.discover.status.${row.itemStatus}`)}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap">
                        {row.match
                          ? (
                              <>
                                <div className="font-medium">{row.match.projectName}</div>
                                <div className="text-xs text-muted-foreground">{row.match.projectDomain}</div>
                              </>
                            )
                          : (
                              <span className="text-muted-foreground">
                                {pending ? '—' : t('page.discover.noMatch')}
                              </span>
                            )}
                      </td>
                      <td className="px-3 py-2">
                        {row.match
                          ? (
                              <Badge variant={kindVariant(row.match.matchKind)}>
                                {t(`page.discover.kind.${row.match.matchKind}`)}
                              </Badge>
                            )
                          : '—'}
                      </td>
                      <td className="px-3 py-2 max-w-[200px] break-words">
                        {row.match?.expectedAnchor || '—'}
                      </td>
                      <td className="px-3 py-2 max-w-[240px] break-all">
                        {row.match?.suggestedTargetUrl || '—'}
                      </td>
                      <td className="px-3 py-2 max-w-[240px] break-all text-muted-foreground">
                        {row.match?.foundHref || '—'}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  )
}
