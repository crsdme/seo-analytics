import { ExternalLink, FolderOpen, FolderPlus, Loader2, RefreshCw } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { PermissionGate } from '@/components'
import { Button, buttonVariants } from '@/components/ui'
import { cn } from '@/utils/lib/utils'

export function ActionBar({
  projectId,
  rootBound,
  ensurePending,
  syncPending,
  masterSheetUrl,
  rootFolderUrl,
  onEnsureTree,
  onSyncSheets,
}: {
  projectId?: string
  rootBound: boolean
  ensurePending: boolean
  syncPending?: boolean
  masterSheetUrl?: string | null
  rootFolderUrl?: string | null
  onEnsureTree: () => void
  onSyncSheets?: () => void
}) {
  const { t } = useTranslation()
  const busy = Boolean(ensurePending || syncPending)

  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t('page.documents.title')}</h1>
        <p className="text-muted-foreground">{t('page.documents.description')}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {projectId && rootBound && (
          <>
            {masterSheetUrl && (
              <a
                href={masterSheetUrl}
                target="_blank"
                rel="noreferrer"
                className={cn(buttonVariants({ variant: 'default' }))}
              >
                <ExternalLink />
                {t('page.documents.openMaster')}
              </a>
            )}
            {rootFolderUrl && (
              <a
                href={rootFolderUrl}
                target="_blank"
                rel="noreferrer"
                className={cn(buttonVariants({ variant: 'outline' }))}
              >
                <FolderOpen />
                {t('page.documents.openRootFolder')}
              </a>
            )}
            <PermissionGate permission={['project.edit', 'other.admin']}>
              {onSyncSheets && (
                <Button
                  variant="outline"
                  onClick={onSyncSheets}
                  disabled={busy}
                  title={t('page.documents.syncSheetsHint')}
                >
                  {syncPending
                    ? <Loader2 className="animate-spin" />
                    : <RefreshCw />}
                  {t('page.documents.syncSheets')}
                </Button>
              )}
              <Button
                variant="outline"
                onClick={onEnsureTree}
                disabled={busy}
              >
                {ensurePending
                  ? <Loader2 className="animate-spin" />
                  : <FolderPlus />}
                {t('page.documents.ensureTree')}
              </Button>
            </PermissionGate>
          </>
        )}
      </div>
    </div>
  )
}
