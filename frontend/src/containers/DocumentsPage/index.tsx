import { Folder, File, ExternalLink, Loader2, FolderPlus, FolderOpen } from 'lucide-react'
import { Helmet } from 'react-helmet-async'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'

import { toApiError } from '@/api/errors'
import { useBindDrive, useDriveList, useEnsureDriveTree } from '@/api/hooks/drive'
import { useGooglePickerSession, useGoogleStatus } from '@/api/hooks/google-integration'
import { useSyncSheets } from '@/api/hooks/sheets'
import { ActiveProjectEmptyState, PermissionGate } from '@/components'
import { Button, Input } from '@/components/ui'
import { useActiveProject } from '@/contexts/ActiveProjectContext'
import { pickDriveFolder } from '@/utils/google-picker'
import { ActionBar } from './components/action-bar'
import { AttachListedFileButton, AttachmentsPanel } from './components/attachments-panel'

export function DocumentsPage() {
  const { t } = useTranslation()
  const [params, setParams] = useSearchParams()
  const { projectId, project: selected } = useActiveProject()
  const parentId = params.get('parentId') || undefined
  const [picking, setPicking] = useState(false)
  const [browseFilter, setBrowseFilter] = useState('')

  const google = useGoogleStatus()
  const list = useDriveList(projectId, parentId)
  const bind = useBindDrive()
  const ensure = useEnsureDriveTree()
  const syncSheets = useSyncSheets()
  const pickerSession = useGooglePickerSession()
  const [masterSheetUrl, setMasterSheetUrl] = useState<string | null>(null)

  const hasDriveScope = Boolean(google.data?.hasDrive)
  const hasSheetsWrite = Boolean(google.data?.hasSheetsWrite)
  const rootFolderId = selected?.driveFolderId || list.data?.rootFolderId || null
  const rootBound = Boolean(rootFolderId)
  const bindBusy = bind.isPending || pickerSession.isPending || picking
  const autoProvisionToastShown = useRef(false)

  const resolvedMasterUrl = useMemo(() => {
    if (masterSheetUrl) return masterSheetUrl
    if (selected?.masterSheetId) {
      return `https://docs.google.com/spreadsheets/d/${selected.masterSheetId}/edit`
    }
    return null
  }, [masterSheetUrl, selected?.masterSheetId])

  const rootFolderUrl = useMemo(() => {
    if (!rootFolderId) return null
    return `https://drive.google.com/drive/folders/${rootFolderId}`
  }, [rootFolderId])

  useEffect(() => {
    autoProvisionToastShown.current = false
    setMasterSheetUrl(null)
  }, [projectId])

  useEffect(() => {
    if (!list.data?.autoProvisioned || autoProvisionToastShown.current) return
    autoProvisionToastShown.current = true
    toast.success(t('page.documents.autoProvisioned'))
  }, [list.data?.autoProvisioned, t])

  const breadcrumbs = useMemo(() => {
    const crumbs: Array<{ label: string; parentId?: string }> = [
      { label: t('page.documents.root'), parentId: undefined },
    ]
    if (parentId && list.data?.parent) {
      crumbs.push({ label: list.data.parent.name, parentId })
    }
    return crumbs
  }, [list.data?.parent, parentId, t])

  const filteredBrowseItems = useMemo(() => {
    const items = list.data?.items ?? []
    const q = browseFilter.trim().toLowerCase()
    if (!q) return items
    return items.filter(item => item.name.toLowerCase().includes(q))
  }, [browseFilter, list.data?.items])

  useEffect(() => {
    setBrowseFilter('')
  }, [parentId])

  function patchParams(patch: Record<string, string | null | undefined>) {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries(patch)) {
      if (value == null || value === '') next.delete(key)
      else next.set(key, value)
    }
    setParams(next, { replace: true })
  }

  async function onCreateRoot() {
    if (!projectId) return
    try {
      await bind.mutateAsync({
        projectId,
        create: true,
        connectionId: selected?.googleConnectionId ?? undefined,
      })
      toast.success(t('page.documents.bindCreated'))
      patchParams({ parentId: null })
      void list.refetch()
    }
    catch (err) {
      toast.error(toApiError(err).message || t('toast.error'))
    }
  }

  async function onPickRoot() {
    if (!projectId || !selected) return
    setPicking(true)
    try {
      const session = await pickerSession.mutateAsync(selected.googleConnectionId ?? undefined)
      const picked = await pickDriveFolder(session, t('page.documents.pickerTitle'))
      if (!picked) return
      await bind.mutateAsync({
        projectId,
        folderId: picked.id,
        create: false,
        connectionId: session.connectionId,
        pickerAccessToken: session.accessToken,
      })
      toast.success(t('page.documents.bindPicked'))
      patchParams({ parentId: null })
      void list.refetch()
    }
    catch (err) {
      toast.error(toApiError(err).message || t('toast.error'))
    }
    finally {
      setPicking(false)
    }
  }

  async function onEnsureTree() {
    if (!projectId) return
    try {
      const result = await ensure.mutateAsync({ projectId })
      toast.success(
        t('page.documents.ensureDone', { count: result.created.length }),
      )
      void list.refetch()
    }
    catch (err) {
      toast.error(toApiError(err).message || t('toast.error'))
    }
  }

  async function onSyncSheets() {
    if (!projectId) return
    if (!hasSheetsWrite) {
      toast.error(t('page.documents.generateNeedSheetsWrite'))
      return
    }
    try {
      const result = await syncSheets.mutateAsync({ projectId })
      if (result.master.spreadsheetUrl) setMasterSheetUrl(result.master.spreadsheetUrl)
      const totalRows = result.domains.reduce((sum, d) => sum + d.rowsWritten, 0)
      toast.success(
        t('page.documents.syncSheetsDone', {
          rows: totalRows,
          master: result.master.spreadsheetName,
        }),
      )
      void list.refetch()
    }
    catch (err) {
      toast.error(toApiError(err).message || t('toast.error'))
    }
  }

  return (
    <>
      <Helmet>
        <title>{t('page.documents.title')}</title>
      </Helmet>
      <div className="space-y-6">
        <ActionBar
          projectId={projectId}
          rootBound={rootBound}
          syncPending={syncSheets.isPending}
          masterSheetUrl={resolvedMasterUrl}
          rootFolderUrl={rootFolderUrl}
          onSyncSheets={() => void onSyncSheets()}
          ensurePending={ensure.isPending}
          onEnsureTree={() => void onEnsureTree()}
        />

        {!projectId && <ActiveProjectEmptyState hint={t('page.documents.needProject')} />}

        {projectId && !hasDriveScope && (
          <div className="rounded-sm border p-4 text-sm">
            <p className="font-medium">{t('page.documents.needDriveScope')}</p>
            <p className="mt-1 text-muted-foreground">{t('page.documents.needDriveScopeHint')}</p>
            <Link
              to="/settings/integrations"
              className="mt-3 inline-flex h-8 items-center rounded-md border px-3 text-sm hover:bg-accent"
            >
              {t('page.documents.openIntegrations')}
            </Link>
          </div>
        )}

        {projectId && hasDriveScope && list.isLoading && !rootBound && (
          <p className="text-sm text-muted-foreground flex items-center gap-2">
            <Loader2 className="size-4 animate-spin" />
            {t('page.documents.autoProvisioning')}
          </p>
        )}

        {projectId && hasDriveScope && list.isError && !rootBound && (
          <div className="rounded-sm border p-4 text-sm">
            <p className="font-medium">{t('page.documents.needFolder')}</p>
            <p className="mt-1 text-muted-foreground">
              {toApiError(list.error).message || t('page.documents.needFolderHint')}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <PermissionGate permission={['project.edit', 'other.admin']}>
                <Button onClick={() => void onCreateRoot()} disabled={bindBusy}>
                  {bind.isPending && !picking ? <Loader2 className="animate-spin" /> : <FolderPlus />}
                  {t('page.documents.createRoot')}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => void onPickRoot()}
                  disabled={bindBusy}
                >
                  {picking || pickerSession.isPending
                    ? <Loader2 className="animate-spin" />
                    : <FolderOpen />}
                  {t('page.documents.pickFolder')}
                </Button>
              </PermissionGate>
            </div>
          </div>
        )}

        {projectId && rootBound && (
          <div className="space-y-6">
            <AttachmentsPanel
              projectId={projectId}
              connectionId={selected?.googleConnectionId}
              parentFolderId={parentId || selected?.driveFolderId || list.data?.rootFolderId || undefined}
              enabled={hasDriveScope}
            />

            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-medium">{t('page.documents.browseTitle')}</h2>
                <Input
                  value={browseFilter}
                  onChange={e => setBrowseFilter(e.target.value)}
                  placeholder={t('page.documents.filterPlaceholder')}
                  className="h-8 max-w-xs"
                />
              </div>
              <nav className="flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
                {breadcrumbs.map((crumb, idx) => (
                  <span key={`${crumb.label}-${idx}`} className="flex items-center gap-1">
                    {idx > 0 && <span>/</span>}
                    {idx === breadcrumbs.length - 1
                      ? <span className="text-foreground">{crumb.label}</span>
                      : (
                          <button
                            type="button"
                            className="hover:underline"
                            onClick={() => patchParams({ parentId: crumb.parentId ?? null })}
                          >
                            {crumb.label}
                          </button>
                        )}
                  </span>
                ))}
              </nav>

              {list.isLoading && (
                <p className="text-sm text-muted-foreground">{t('form.loading')}</p>
              )}

              {list.isError && (
                <p className="text-sm text-destructive">
                  {toApiError(list.error).message || t('toast.error')}
                </p>
              )}

              {!list.isLoading && !list.isError && (list.data?.items.length ?? 0) === 0 && (
                <p className="text-sm text-muted-foreground">{t('page.documents.empty')}</p>
              )}

              {!list.isLoading && !list.isError && (list.data?.items.length ?? 0) > 0
                && filteredBrowseItems.length === 0 && (
                <p className="text-sm text-muted-foreground">{t('page.documents.filterEmpty')}</p>
              )}

              <ul className="divide-y rounded-sm border">
                {filteredBrowseItems.map((item) => {
                  const Icon = item.isFolder ? Folder : File
                  return (
                    <li
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                        {item.isFolder
                          ? (
                              <button
                                type="button"
                                className="truncate font-medium hover:underline"
                                onClick={() => patchParams({ parentId: item.id })}
                              >
                                {item.name}
                              </button>
                            )
                          : (
                              <span className="truncate font-medium">{item.name}</span>
                            )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {!item.isFolder && (
                          <AttachListedFileButton
                            projectId={projectId}
                            connectionId={selected?.googleConnectionId}
                            driveFileId={item.id}
                          />
                        )}
                        {item.webViewLink && (
                          <a
                            href={item.webViewLink}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            {t('page.documents.openInDrive')}
                          </a>
                        )}
                      </div>
                    </li>
                  )
                })}
              </ul>
            </div>
          </div>
        )}
      </div>
    </>
  )
}
