import type {
  InternalLinkSuggestion,
  TextBriefPayload,
  TextCheckReport,
  TextDocumentSource,
  TextDocumentStatus,
  TextEditorPrefs,
} from '@seo/shared'
import {
  firstMarkdownH1,
  formatTextBriefForCopy,
  isBlankTextDocumentTitle,
  resolveTextDocumentTitle,
} from '@seo/shared'
import {
  ArrowLeft,
  Check,
  ClipboardCopy,
  Cloud,
  Download,
  History,
  Link2,
  Loader2,
  Save,
  SearchCheck,
  X,
} from 'lucide-react'
import { Helmet } from 'react-helmet-async'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'

import {
  useImportTextUrl,
  usePushTextDocumentDrive,
  useRestoreTextRevision,
  useSaveTextDocument,
  useSuggestInternalLinks,
  useTextCheck,
  useTextDocument,
  useTextRevisions,
} from '@/api/hooks/text'
import { LanguageButton, PermissionGate, SelectMenu, ThemeButton } from '@/components'
import { Button, Input } from '@/components/ui'

import { EMPTY_BRIEF, buildCopyPayload } from './brief-helpers'
import { GuidelinesPanel } from './components/guidelines-panel'
import { formatHtml, TiptapEditor, type ContentPane } from './components/tiptap-editor'

const STATUSES: TextDocumentStatus[] = ['draft', 'tz_ready', 'in_progress', 'review', 'done']

export function TextStudioEditorPage() {
  const { t } = useTranslation()
  const { id } = useParams<{ id: string }>()
  const [params] = useSearchParams()
  const docQuery = useTextDocument(id)
  const revisions = useTextRevisions(id)
  const saveMut = useSaveTextDocument()
  const checkMut = useTextCheck()
  const restoreMut = useRestoreTextRevision()
  const importMut = useImportTextUrl()
  const suggestMut = useSuggestInternalLinks()
  const pushMut = usePushTextDocumentDrive()

  const [title, setTitle] = useState('')
  const [status, setStatus] = useState<TextDocumentStatus>('draft')
  const [pane, setPane] = useState<ContentPane>('text')
  const [tzMarkdown, setTzMarkdown] = useState('')
  const [bodyMarkdown, setBodyMarkdown] = useState('')
  const [brief, setBrief] = useState<TextBriefPayload>(EMPTY_BRIEF)
  const [metaTitle, setMetaTitle] = useState('')
  const [metaDescription, setMetaDescription] = useState('')
  const [slug, setSlug] = useState('')
  const [prefs, setPrefs] = useState<TextEditorPrefs>({
    width: 'comfortable',
    fontSize: 17,
    lineHeight: 1.8,
  })
  const [sources, setSources] = useState<TextDocumentSource[]>([])
  const [report, setReport] = useState<TextCheckReport | null>(null)
  const [dirty, setDirty] = useState(false)
  const [savedFlash, setSavedFlash] = useState(false)
  const [sidebarW, setSidebarW] = useState(380)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [importUrl, setImportUrl] = useState('')
  const [suggestions, setSuggestions] = useState<InternalLinkSuggestion[]>([])
  const hydrated = useRef<string | null>(null)
  const dragRef = useRef<{ startX: number; startW: number } | null>(null)
  const dirtyRef = useRef(false)
  const savingRef = useRef(false)
  const draftRef = useRef({
    title,
    status,
    brief,
    tzMarkdown,
    bodyMarkdown,
    metaTitle,
    metaDescription,
    slug,
    prefs,
    sources,
  })

  draftRef.current = {
    title,
    status,
    brief,
    tzMarkdown,
    bodyMarkdown,
    metaTitle,
    metaDescription,
    slug,
    prefs,
    sources,
  }
  dirtyRef.current = dirty

  useEffect(() => {
    const doc = docQuery.data
    if (!doc || hydrated.current === doc.id) return
    setTitle(doc.title)
    setStatus(doc.status)
    setTzMarkdown(doc.tzMarkdown)
    setBodyMarkdown(doc.bodyMarkdown)
    setBrief(doc.brief)
    setMetaTitle(doc.metaTitle)
    setMetaDescription(doc.metaDescription)
    setSlug(doc.slug)
    setPrefs(doc.editorPrefs)
    setSources(doc.sources)
    setDirty(false)
    setReport(null)
    hydrated.current = doc.id
    const tab = params.get('tab')
    if (tab === 'text' || tab === 'tz') setPane(tab)

    // Auto-check on open with the loaded document (not stale React state).
    void (async () => {
      try {
        const result = await checkMut.mutateAsync({
          brief: doc.brief,
          markdown: doc.bodyMarkdown,
          meta: {
            title: doc.metaTitle,
            description: doc.metaDescription,
            slug: doc.slug,
          },
          sources: doc.sources.map(s => ({
            id: s.id,
            kind: s.kind,
            label: s.label,
            url: s.url ?? undefined,
            text: s.text,
          })),
        })
        if (hydrated.current === doc.id) setReport(result)
      }
      catch {
        // Keep silent on open — user can re-run Check manually.
      }
    })()
  }, [docQuery.data, params, checkMut])

  const activeMarkdown = pane === 'tz' ? tzMarkdown : bodyMarkdown
  const titlePlaceholder = firstMarkdownH1(bodyMarkdown) || t('page.textStudio.untitled')
  const displayTitle = isBlankTextDocumentTitle(title) ? '' : title

  function draftKey(draft: typeof draftRef.current) {
    return JSON.stringify(draft)
  }

  async function persist(opts: { createRevision: boolean; silent?: boolean }) {
    if (!id || savingRef.current) return false
    const snap = { ...draftRef.current }
    const resolvedTitle = resolveTextDocumentTitle(snap.title, snap.bodyMarkdown)
    const savedKey = draftKey({ ...snap, title: resolvedTitle })
    savingRef.current = true
    try {
      await saveMut.mutateAsync({
        id,
        title: resolvedTitle,
        status: snap.status,
        brief: snap.brief,
        tzMarkdown: snap.tzMarkdown,
        bodyMarkdown: snap.bodyMarkdown,
        metaTitle: snap.metaTitle,
        metaDescription: snap.metaDescription,
        slug: snap.slug,
        editorPrefs: snap.prefs,
        sources: snap.sources,
        createRevision: opts.createRevision,
      })
      if (isBlankTextDocumentTitle(draftRef.current.title)) {
        setTitle(resolvedTitle)
      }
      const now = draftRef.current
      const nowKey = draftKey({
        ...now,
        title: resolveTextDocumentTitle(now.title, now.bodyMarkdown),
      })
      // Clear dirty only if the editor still matches what we saved.
      if (nowKey === savedKey) {
        setDirty(false)
        dirtyRef.current = false
        setSavedFlash(true)
        window.setTimeout(() => setSavedFlash(false), 1500)
      }
      if (!opts.silent) toast.success(t('page.textStudio.saved'))
      return true
    }
    catch {
      if (!opts.silent) toast.error(t('toast.error'))
      return false
    }
    finally {
      savingRef.current = false
      // If edits landed during save, queue another quiet autosave.
      if (opts.silent && dirtyRef.current) {
        window.setTimeout(() => {
          if (dirtyRef.current && !savingRef.current) {
            void persist({ createRevision: false, silent: true })
          }
        }, 800)
      }
    }
  }

  async function runCheck() {
    try {
      const result = await checkMut.mutateAsync({
        brief,
        markdown: bodyMarkdown,
        meta: { title: metaTitle, description: metaDescription, slug },
        sources: sources.map(s => ({
          id: s.id,
          kind: s.kind,
          label: s.label,
          url: s.url ?? undefined,
          text: s.text,
        })),
      })
      setReport(result)
    }
    catch {
      toast.error(t('toast.error'))
    }
  }

  async function onSave() {
    await persist({ createRevision: true, silent: false })
  }

  // Debounced autosave (no revision spam).
  useEffect(() => {
    if (!dirty || !id) return
    const timer = window.setTimeout(() => {
      void persist({ createRevision: false, silent: true })
    }, 2000)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- debounce on draft edits via dirty + fields
  }, [
    dirty,
    id,
    title,
    status,
    brief,
    tzMarkdown,
    bodyMarkdown,
    metaTitle,
    metaDescription,
    slug,
    prefs,
    sources,
  ])

  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!dirtyRef.current) return
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [])

  async function onCopyTz() {
    const text = tzMarkdown.trim() || buildCopyPayload(brief)
    await navigator.clipboard.writeText(text.includes('## 7.') ? text : formatTextBriefForCopy(brief, tzMarkdown))
    toast.success(t('page.textStudio.copiedTz'))
  }

  async function onExport(kind: 'md' | 'html') {
    let content = bodyMarkdown
    if (kind === 'html') {
      const { marked } = await import('marked')
      const raw = marked.parse(bodyMarkdown || '', { async: false }) as string
      content = formatHtml(raw)
    }
    await navigator.clipboard.writeText(content)
    toast.success(t('page.textStudio.exported'))
  }

  function onResizeStart(e: React.PointerEvent) {
    dragRef.current = { startX: e.clientX, startW: sidebarW }
    ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
  }

  function onResizeMove(e: React.PointerEvent) {
    if (!dragRef.current) return
    const delta = dragRef.current.startX - e.clientX
    setSidebarW(Math.min(640, Math.max(320, dragRef.current.startW + delta)))
  }

  function onResizeEnd() {
    dragRef.current = null
  }

  if (docQuery.isLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="animate-spin" />
      </div>
    )
  }

  if (!docQuery.data) {
    return (
      <div className="p-6">
        <p>{t('page.textStudio.notFound')}</p>
        <Button variant="outline" render={<Link to="/text-editor" />}>
          {t('page.textStudio.back')}
        </Button>
      </div>
    )
  }

  return (
    <>
      <Helmet>
        <title>{resolveTextDocumentTitle(title, bodyMarkdown) || t('page.textStudio.title')}</title>
      </Helmet>
      <div className="fixed inset-0 z-10 flex flex-col bg-background">
        <div className="hidden border-b px-3 py-2 2xl:block">
          <div className="flex h-[50px] items-center gap-2 rounded border px-3 shadow-sm">
            <Button variant="ghost" size="icon-sm" render={<Link to="/text-editor" />}>
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <input
              className="w-[180px] truncate bg-transparent text-sm font-medium outline-none placeholder:text-muted-foreground"
              value={displayTitle}
              placeholder={titlePlaceholder}
              onChange={(e) => {
                setTitle(e.target.value)
                setDirty(true)
              }}
            />
            <div className="mx-2 flex flex-1 items-center justify-center">
              <div className="inline-flex rounded border p-0.5">
                <button
                  type="button"
                  className={`rounded-sm px-3 py-1 text-xs font-semibold ${pane === 'text' ? 'bg-muted' : ''}`}
                  onClick={() => setPane('text')}
                >
                  {t('page.textStudio.tab.text')}
                </button>
                <button
                  type="button"
                  className={`rounded-sm px-3 py-1 text-xs font-semibold ${pane === 'tz' ? 'bg-muted' : ''}`}
                  onClick={() => setPane('tz')}
                >
                  {t('page.textStudio.tab.tz')}
                </button>
              </div>
            </div>
            <div className="w-[148px] shrink-0">
              <SelectMenu
                options={STATUSES.map(s => ({
                  value: s,
                  label: t(`page.textStudio.status.${s}`),
                }))}
                value={status}
                onValueChange={(value) => {
                  const next = typeof value === 'string' ? value : status
                  setStatus(next as TextDocumentStatus)
                  setDirty(true)
                }}
                className="z-[200]"
                triggerClassName="h-8 w-[148px] justify-between px-2 text-xs"
              />
            </div>
            {savedFlash || !dirty ? (
              <Check className="h-3.5 w-3.5 text-emerald-500" />
            ) : (
              <span className="text-xs text-muted-foreground">•</span>
            )}
            {importOpen ? (
              <div className="flex shrink-0 items-center gap-1.5">
                <Input
                  autoFocus
                  className="h-8 w-[220px] text-xs"
                  placeholder={t('page.textStudio.importPlaceholder')}
                  value={importUrl}
                  onChange={e => setImportUrl(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      setImportOpen(false)
                      setImportUrl('')
                    }
                    if (e.key === 'Enter' && importUrl.trim() && id) {
                      e.preventDefault()
                      void importMut.mutateAsync({ documentId: id, url: importUrl, seedBody: false })
                        .then((res) => {
                          setSources(res.document.sources)
                          toast.success(t('page.textStudio.importQueued'))
                          setImportUrl('')
                          setImportOpen(false)
                        })
                        .catch(() => toast.error(t('toast.error')))
                    }
                  }}
                />
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!importUrl.trim() || importMut.isPending}
                  onClick={() => {
                    if (!id) return
                    void importMut.mutateAsync({ documentId: id, url: importUrl, seedBody: false })
                      .then((res) => {
                        setSources(res.document.sources)
                        toast.success(t('page.textStudio.importQueued'))
                        setImportUrl('')
                        setImportOpen(false)
                      })
                      .catch(() => toast.error(t('toast.error')))
                  }}
                >
                  {importMut.isPending
                    ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    : t('page.textStudio.import')}
                </Button>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  type="button"
                  onClick={() => {
                    setImportOpen(false)
                    setImportUrl('')
                  }}
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              </div>
            ) : (
              <Button
                size="icon-sm"
                variant="ghost"
                type="button"
                title={t('page.textStudio.importTitle')}
                onClick={() => setImportOpen(true)}
              >
                <Link2 className="h-3.5 w-3.5" />
              </Button>
            )}
            <PermissionGate permission={['text.edit', 'other.admin']}>
              <Button
                size="icon-sm"
                variant="ghost"
                title={t('page.textStudio.save')}
                onClick={() => void onSave()}
                disabled={saveMut.isPending}
              >
                {saveMut.isPending ? <Loader2 className="animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              </Button>
            </PermissionGate>
            <Button
              size="icon-sm"
              variant="ghost"
              title={t('page.textStudio.history')}
              onClick={() => setHistoryOpen(v => !v)}
            >
              <History className="h-3.5 w-3.5" />
            </Button>
            <Button
              size="icon-sm"
              variant="ghost"
              title={t('page.textStudio.exportMd')}
              onClick={() => void onExport('md')}
            >
              <Download className="h-3.5 w-3.5" />
            </Button>
            <Button
              size="icon-sm"
              variant="ghost"
              title={t('page.textStudio.exportHtml')}
              onClick={() => void onExport('html')}
            >
              <span className="text-[10px] font-semibold">HTML</span>
            </Button>
            <Button
              size="icon-sm"
              variant="ghost"
              title={t('page.textStudio.copyTz')}
              onClick={() => void onCopyTz()}
            >
              <ClipboardCopy className="h-3.5 w-3.5" />
            </Button>
            <PermissionGate permission={['text.edit', 'other.admin']}>
              <Button
                size="icon-sm"
                variant="ghost"
                title={t('page.textStudio.pushDrive')}
                disabled={pushMut.isPending || saveMut.isPending}
                onClick={() => {
                  if (!id) return
                  void (async () => {
                    try {
                      if (dirty) await onSave()
                      const res = await pushMut.mutateAsync({ documentId: id })
                      const base = res.created
                        ? t('page.textStudio.driveCreated')
                        : t('page.textStudio.driveUpdated')
                      toast.success(
                        docQuery.data?.sitePageId
                          ? `${base}. ${t('page.textStudio.driveSyncedQueued')}`
                          : base,
                      )
                      if (res.url) window.open(res.url, '_blank', 'noopener,noreferrer')
                    }
                    catch {
                      toast.error(t('toast.error'))
                    }
                  })()
                }}
              >
                <Cloud className="h-3.5 w-3.5" />
              </Button>
            </PermissionGate>
            <ThemeButton size="icon-sm" variant="ghost" />
            <LanguageButton size="icon-sm" variant="ghost" />
            <Button size="sm" onClick={() => void runCheck()} disabled={checkMut.isPending}>
              {checkMut.isPending ? <Loader2 className="animate-spin" /> : <SearchCheck className="h-3.5 w-3.5" />}
              {t('page.textStudio.check')}
            </Button>
          </div>
        </div>

        {/* compact top for <2xl */}
        <div className="flex items-center gap-2 border-b px-2 py-2 2xl:hidden">
          <Button variant="ghost" size="icon" render={<Link to="/text-editor" />}>
            <ArrowLeft />
          </Button>
          <input
            className="min-w-0 flex-1 bg-transparent text-base font-medium outline-none placeholder:text-muted-foreground"
            value={displayTitle}
            placeholder={titlePlaceholder}
            onChange={(e) => {
              setTitle(e.target.value)
              setDirty(true)
            }}
          />
          <ThemeButton size="icon-sm" variant="ghost" />
          <LanguageButton size="icon-sm" variant="ghost" />
          <Button size="sm" variant="outline" onClick={() => void onSave()}>
            <Save className="h-4 w-4" />
          </Button>
        </div>
        <div className="flex gap-2 border-b px-2 py-2 2xl:hidden">
          <button
            type="button"
            className={`rounded px-3 py-2 text-sm ${pane === 'text' ? 'bg-muted' : ''}`}
            onClick={() => setPane('text')}
          >
            {t('page.textStudio.tab.text')}
          </button>
          <button
            type="button"
            className={`rounded px-3 py-2 text-sm ${pane === 'tz' ? 'bg-muted' : ''}`}
            onClick={() => setPane('tz')}
          >
            {t('page.textStudio.tab.tz')}
          </button>
          <Button size="sm" className="ml-auto" onClick={() => void runCheck()}>
            {t('page.textStudio.check')}
          </Button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          <div className="min-h-0 min-w-0 flex-1 border-b md:border-b-0">
            <TiptapEditor
              key={`${id}-${pane}`}
              markdown={activeMarkdown}
              prefs={prefs}
              onPrefsChange={(p) => {
                setPrefs(p)
                setDirty(true)
              }}
              placeholder={
                pane === 'tz'
                  ? t('page.textStudio.editor.tzPlaceholder')
                  : t('page.textStudio.editor.textPlaceholder')
              }
              onChange={(md) => {
                if (pane === 'tz') setTzMarkdown(md)
                else setBodyMarkdown(md)
                setDirty(true)
              }}
            />
          </div>

          <div
            role="separator"
            aria-orientation="vertical"
            className="group hidden w-1.5 shrink-0 cursor-col-resize items-center justify-center md:flex"
            onPointerDown={onResizeStart}
            onPointerMove={onResizeMove}
            onPointerUp={onResizeEnd}
          >
            <span className="h-8 w-0.5 rounded-full bg-border group-hover:bg-primary/60" />
          </div>

          <aside
            className="min-h-0 flex-1 overflow-hidden border-t md:flex-none md:border-t-0"
            style={{ width: undefined, ...(typeof window !== 'undefined' && window.innerWidth >= 768 ? { width: sidebarW } : {}) }}
          >
            <div className="flex h-full flex-col overflow-hidden border-0 md:m-2 md:ml-0 md:rounded md:border">
              <div className="min-h-0 flex-1 overflow-hidden">
                <GuidelinesPanel
                  report={report}
                  brief={brief}
                  onBriefChange={(b) => {
                    setBrief(b)
                    setDirty(true)
                  }}
                  metaTitle={metaTitle}
                  metaDescription={metaDescription}
                  slug={slug}
                  onMetaChange={(p) => {
                    if (p.metaTitle !== undefined) setMetaTitle(p.metaTitle)
                    if (p.metaDescription !== undefined) setMetaDescription(p.metaDescription)
                    if (p.slug !== undefined) setSlug(p.slug)
                    setDirty(true)
                  }}
                  sources={sources}
                  onAddSourceText={(text) => {
                    setSources(s => [
                      ...s,
                      {
                        id: crypto.randomUUID(),
                        kind: 'paste',
                        label: 'paste',
                        text,
                        createdAt: new Date().toISOString(),
                      },
                    ])
                    setDirty(true)
                  }}
                  suggestions={suggestions}
                  suggestBusy={suggestMut.isPending}
                  onSuggestLinks={() => {
                    if (!docQuery.data) return
                    void suggestMut.mutateAsync({
                      projectId: docQuery.data.projectId,
                      markdown: bodyMarkdown,
                      limit: 12,
                    }).then(setSuggestions).catch(() => toast.error(t('toast.error')))
                  }}
                  onSyncPages={() => {
                    if (!docQuery.data) return
                    void suggestMut.mutateAsync({
                      projectId: docQuery.data.projectId,
                      markdown: '',
                      limit: 20,
                    }).then(setSuggestions).catch(() => toast.error(t('toast.error')))
                  }}
                />
              </div>
            </div>
          </aside>
        </div>

        {historyOpen && (
          <div className="absolute right-4 top-20 z-50 w-80 rounded border bg-card p-3 shadow-xl">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-semibold">{t('page.textStudio.history')}</span>
              <Button size="xs" variant="ghost" onClick={() => setHistoryOpen(false)}>
                {t('page.textStudio.historyClose')}
              </Button>
            </div>
            <ul className="max-h-72 space-y-1 overflow-auto text-xs">
              {(revisions.data ?? []).map(r => (
                <li key={r.id} className="flex items-center justify-between gap-2 rounded border px-2 py-1.5">
                  <span className="truncate text-muted-foreground">
                    {new Date(r.createdAt).toLocaleString()}
                  </span>
                  <Button
                    size="xs"
                    variant="outline"
                    disabled={restoreMut.isPending}
                    onClick={() => {
                      if (!id) return
                      void restoreMut.mutateAsync({ documentId: id, revisionId: r.id })
                        .then((doc) => {
                          hydrated.current = null
                          setTzMarkdown(doc.tzMarkdown)
                          setBodyMarkdown(doc.bodyMarkdown)
                          setTitle(doc.title)
                          setStatus(doc.status)
                          setMetaTitle(doc.metaTitle)
                          setMetaDescription(doc.metaDescription)
                          setSlug(doc.slug)
                          setDirty(false)
                          toast.success(t('page.textStudio.restored'))
                        })
                        .catch(() => toast.error(t('toast.error')))
                    }}
                  >
                    {t('page.textStudio.historyRestore')}
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </>
  )
}
