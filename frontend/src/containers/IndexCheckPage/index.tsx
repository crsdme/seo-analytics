import type { IndexCheckVerdict } from '@seo/shared'
import {
  Check,
  ClipboardCopy,
  Loader2,
  Pause,
  Play,
  SearchCheck,
} from 'lucide-react'
import { Helmet } from 'react-helmet-async'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import {
  useCreateIndexCheck,
  useIndexCheck,
  usePauseIndexCheck,
  useResumeIndexCheck,
} from '@/api/hooks/index-check'
import { PermissionGate } from '@/components'
import { Badge, Button } from '@/components/ui'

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

function verdictVariant(
  verdict: IndexCheckVerdict | null,
): 'default' | 'secondary' | 'outline' | 'destructive' {
  if (verdict === 'found') return 'default'
  if (verdict === 'not_found') return 'secondary'
  if (verdict === 'blocked') return 'destructive'
  if (verdict === 'error') return 'destructive'
  return 'outline'
}

export function IndexCheckPage() {
  const { t } = useTranslation()
  const [text, setText] = useState('')
  const [jobId, setJobId] = useState<string | undefined>()
  const [copied, setCopied] = useState(false)
  const createJob = useCreateIndexCheck()
  const pauseJob = usePauseIndexCheck()
  const resumeJob = useResumeIndexCheck()
  const job = useIndexCheck(jobId)

  const items = job.data?.items ?? []
  const progress = job.data
    ? Math.round((job.data.doneCount / Math.max(job.data.totalCount, 1)) * 100)
    : 0
  const running = createJob.isPending || job.data?.status === 'running'
  const paused = job.data?.status === 'paused'

  const csvRows = useMemo(
    () =>
      items
        .filter(r => r.status === 'done' || r.status === 'error')
        .map(r => ({
          url: r.url,
          verdict: r.verdict ?? '',
          errorMessage: r.errorMessage ?? '',
        })),
    [items],
  )

  function toCsv(rows: Array<{ url: string; verdict: string; errorMessage: string }>): string {
    const escape = (v: string) => {
      if (/[",\n]/.test(v)) return `"${v.replace(/"/g, '""')}"`
      return v
    }
    const lines = rows.map(r =>
      [r.url, r.verdict, r.errorMessage].map(escape).join(','),
    )
    return ['url,verdict,errorMessage', ...lines].join('\n')
  }

  async function onSubmit() {
    const urls = parseUrls(text)
    if (urls.length === 0) {
      toast.error(t('page.indexCheck.needUrls'))
      return
    }
    try {
      const created = await createJob.mutateAsync({ urls })
      setJobId(created.id)
      toast.success(t('page.indexCheck.started', { count: created.totalCount }))
    }
    catch {
      toast.error(t('toast.error'))
    }
  }

  async function onPause() {
    if (!jobId) return
    try {
      await pauseJob.mutateAsync(jobId)
      await job.refetch()
      toast.success(t('page.indexCheck.paused'))
    }
    catch {
      toast.error(t('toast.error'))
    }
  }

  async function onResume() {
    if (!jobId) return
    try {
      await resumeJob.mutateAsync(jobId)
      await job.refetch()
      toast.success(t('page.indexCheck.resumed'))
    }
    catch {
      toast.error(t('toast.error'))
    }
  }

  async function onCopyCsv() {
    if (csvRows.length === 0) {
      toast.error(t('page.indexCheck.nothingToCopy'))
      return
    }
    await navigator.clipboard.writeText(toCsv(csvRows))
    setCopied(true)
    toast.success(t('page.indexCheck.copied', { count: csvRows.length }))
    window.setTimeout(() => setCopied(false), 2000)
  }

  return (
    <>
      <Helmet>
        <title>{t('page.indexCheck.title')}</title>
      </Helmet>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t('page.indexCheck.title')}</h1>
          <p className="text-muted-foreground">{t('page.indexCheck.description')}</p>
          <p className="mt-2 text-sm text-amber-700 dark:text-amber-300">
            {t('page.indexCheck.disclaimer')}
          </p>
        </div>

        <PermissionGate permission={['link.create', 'other.admin']}>
          <div className="space-y-3">
            <label className="text-sm font-medium" htmlFor="index-check-urls">
              {t('page.indexCheck.urlsLabel')}
            </label>
            <textarea
              id="index-check-urls"
              value={text}
              onChange={e => setText(e.target.value)}
              rows={10}
              placeholder={t('page.indexCheck.urlsPlaceholder')}
              className="w-full min-w-0 rounded-md border border-input bg-transparent px-3 py-2 font-mono text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            />
            <div className="flex flex-wrap items-center gap-2">
              <Button onClick={() => void onSubmit()} disabled={running || pauseJob.isPending}>
                {running ? <Loader2 className="animate-spin" /> : <SearchCheck />}
                {t('page.indexCheck.submit')}
              </Button>
              {job.data?.status === 'running' && (
                <Button variant="outline" onClick={() => void onPause()} disabled={pauseJob.isPending}>
                  <Pause />
                  {t('page.indexCheck.pause')}
                </Button>
              )}
              {paused && (
                <Button variant="outline" onClick={() => void onResume()} disabled={resumeJob.isPending}>
                  <Play />
                  {t('page.indexCheck.resume')}
                </Button>
              )}
              <Button
                variant="outline"
                onClick={() => void onCopyCsv()}
                disabled={csvRows.length === 0}
              >
                {copied ? <Check /> : <ClipboardCopy />}
                {t('page.indexCheck.copyCsv')}
              </Button>
              {job.data && (
                <span className="text-sm text-muted-foreground">
                  {t('page.indexCheck.progress', {
                    done: job.data.doneCount,
                    total: job.data.totalCount,
                    pct: progress,
                  })}
                  {paused ? ` — ${t('page.indexCheck.status.paused')}` : ''}
                </span>
              )}
            </div>
          </div>
        </PermissionGate>

        {items.length > 0 && (
          <div className="overflow-x-auto rounded-md border">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b bg-muted/40 text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 font-medium">{t('page.indexCheck.col.url')}</th>
                  <th className="px-3 py-2 font-medium">{t('page.indexCheck.col.verdict')}</th>
                  <th className="px-3 py-2 font-medium">{t('page.indexCheck.col.error')}</th>
                </tr>
              </thead>
              <tbody>
                {items.map((row) => {
                  const pending = row.status === 'pending' || row.status === 'running'
                  return (
                    <tr key={row.id} className="border-b last:border-0 align-top">
                      <td className="px-3 py-2">
                        <a
                          href={row.url}
                          target="_blank"
                          rel="noreferrer"
                          className="break-all text-primary underline-offset-2 hover:underline"
                        >
                          {row.url}
                        </a>
                        {pending && (
                          <div className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                            <Loader2 className="size-3 animate-spin" />
                            {t(`page.indexCheck.itemStatus.${row.status}`)}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2">
                        {row.verdict
                          ? (
                              <Badge variant={verdictVariant(row.verdict)}>
                                {t(`page.indexCheck.verdict.${row.verdict}`)}
                              </Badge>
                            )
                          : '—'}
                      </td>
                      <td className="px-3 py-2 max-w-[280px] break-words text-muted-foreground">
                        {row.errorMessage || '—'}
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
