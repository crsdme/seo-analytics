import { FilePlus2, Loader2 } from 'lucide-react'
import { Helmet } from 'react-helmet-async'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { useEffect } from 'react'

import {
  useCreateTextDocument,
  useEnsureTextDocument,
  useTextDocuments,
} from '@/api/hooks/text'
import { ActiveProjectEmptyState, PermissionGate } from '@/components'
import { Badge, Button } from '@/components/ui'
import { useActiveProject } from '@/contexts/ActiveProjectContext'

export function TextStudioPage() {
  const { t } = useTranslation()
  const { projectId } = useActiveProject()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const sitePageId = params.get('sitePageId') ?? undefined
  const list = useTextDocuments(projectId)
  const createMut = useCreateTextDocument()
  const ensureMut = useEnsureTextDocument()

  useEffect(() => {
    if (!projectId || !sitePageId) return
    void ensureMut.mutateAsync({ projectId, sitePageId })
      .then(doc => navigate(`/text-editor/${doc.id}?tab=text`, { replace: true }))
      .catch(() => toast.error(t('toast.error')))
    // intentionally once per sitePageId
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, sitePageId])

  if (!projectId) return <ActiveProjectEmptyState />

  if (sitePageId && ensureMut.isPending) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <Loader2 className="animate-spin" />
      </div>
    )
  }

  return (
    <>
      <Helmet>
        <title>{t('page.textStudio.title')}</title>
      </Helmet>
      <div className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{t('page.textStudio.title')}</h1>
            <p className="text-muted-foreground">{t('page.textStudio.description')}</p>
          </div>
          <PermissionGate permission={['text.edit', 'other.admin']}>
            <Button
              disabled={createMut.isPending}
              onClick={() => {
                void createMut.mutateAsync({ projectId, title: t('page.textStudio.untitled') })
                  .then(doc => navigate(`/text-editor/${doc.id}`))
                  .catch(() => toast.error(t('toast.error')))
              }}
            >
              {createMut.isPending ? <Loader2 className="animate-spin" /> : <FilePlus2 />}
              {t('page.textStudio.create')}
            </Button>
          </PermissionGate>
        </div>

        <PermissionGate permission={['text.check', 'other.admin']}>
          <div className="divide-y rounded border">
            {(list.data ?? []).length === 0 && (
              <p className="p-6 text-sm text-muted-foreground">{t('page.textStudio.empty')}</p>
            )}
            {(list.data ?? []).map(doc => (
              <Link
                key={doc.id}
                to={`/text-editor/${doc.id}`}
                className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-muted/40"
              >
                <div className="min-w-0">
                  <div className="truncate font-medium">{doc.title}</div>
                  <div className="text-xs text-muted-foreground">
                    {new Date(doc.updatedAt).toLocaleString()}
                  </div>
                </div>
                <Badge variant="secondary">{t(`page.textStudio.status.${doc.status}`)}</Badge>
              </Link>
            ))}
          </div>
        </PermissionGate>
      </div>
    </>
  )
}

export { TextStudioEditorPage } from './EditorPage'
