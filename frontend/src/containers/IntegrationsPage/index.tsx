import { useQueryClient } from '@tanstack/react-query'
import { ExternalLink, Puzzle } from 'lucide-react'
import { Helmet } from 'react-helmet-async'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'

import {
  useGoogleConnect,
  useGoogleDisconnect,
  useGoogleStatus,
} from '@/api/hooks/google-integration'
import { PermissionGate } from '@/components'
import { Badge, Button } from '@/components/ui'
import { dismissGoogleAuthExpiredToast } from '@/utils/google-auth-toast'

export function IntegrationsPage() {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const [params, setParams] = useSearchParams()
  const status = useGoogleStatus()
  const connect = useGoogleConnect()
  const disconnect = useGoogleDisconnect()

  useEffect(() => {
    if (params.get('google') === 'connected') {
      toast.success(t('page.integrations.google.connectedToast'))
      dismissGoogleAuthExpiredToast()
      params.delete('google')
      setParams(params, { replace: true })
      void status.refetch()
      void qc.invalidateQueries({ queryKey: ['gsc-sync-status'] })
      void qc.invalidateQueries({ queryKey: ['ga-sync-status'] })
      void qc.invalidateQueries({ queryKey: ['gsc-overview'] })
      void qc.invalidateQueries({ queryKey: ['ga-overview'] })
    }
  }, [params, setParams, status, t, qc])

  async function onConnect() {
    try {
      const { url } = await connect.mutateAsync()
      window.location.href = url
    }
    catch {
      toast.error(t('toast.error'))
    }
  }

  async function onDisconnect(connectionId?: string) {
    try {
      await disconnect.mutateAsync(connectionId)
      toast.success(t('page.integrations.google.disconnectedToast'))
    }
    catch {
      toast.error(t('toast.error'))
    }
  }

  const connections = status.data?.connections ?? []

  return (
    <>
      <Helmet>
        <title>{t('page.integrations.title')}</title>
      </Helmet>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t('page.integrations.title')}</h1>
          <p className="text-muted-foreground">{t('page.integrations.description')}</p>
        </div>

        <div className="grid max-w-5xl gap-4 md:grid-cols-2">
          <PermissionGate permission={['integration.google', 'other.admin']}>
            <div className="min-w-0 space-y-4 rounded-sm border p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0 space-y-1">
                  <h2 className="text-lg font-semibold">{t('page.integrations.google.title')}</h2>
                  <p className="text-sm text-muted-foreground">
                    {t('page.integrations.google.description')}
                  </p>
                </div>
                <Button
                  className="shrink-0"
                  onClick={() => void onConnect()}
                  disabled={connect.isPending}
                >
                  {connections.length > 0
                    ? t('page.integrations.google.addAccount')
                    : t('page.integrations.google.connect')}
                </Button>
              </div>

              {status.isLoading && (
                <p className="text-sm text-muted-foreground">{t('form.loading')}</p>
              )}

              {!status.isLoading && connections.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  {t('page.integrations.google.empty')}
                </p>
              )}

              <div className="space-y-2">
                {connections.map(conn => (
                  <div
                    key={conn.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-sm border px-3 py-2 text-sm"
                  >
                    <div>
                      <div className="font-medium">{conn.email ?? '—'}</div>
                      <div className="text-muted-foreground">
                        Search Console:
                        {' '}
                        {conn.hasSearchConsole ? 'OK' : '—'}
                        {' · '}
                        Sheets:
                        {' '}
                        {conn.hasSheetsWrite ? 'R/W' : conn.hasSheets ? 'R' : '—'}
                        {' · '}
                        Analytics:
                        {' '}
                        {conn.hasAnalytics ? 'OK' : '—'}
                        {' · '}
                        Drive:
                        {' '}
                        {conn.hasDrive ? 'OK' : '—'}
                      </div>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => void onDisconnect(conn.id)}
                      disabled={disconnect.isPending}
                    >
                      {t('page.integrations.google.disconnect')}
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          </PermissionGate>

          <div className="min-w-0 space-y-4 rounded-sm border p-5">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-semibold">{t('page.integrations.extension.title')}</h2>
                  <Badge variant="secondary">{t('page.integrations.extension.badge')}</Badge>
                </div>
                <p className="text-sm text-muted-foreground">
                  {t('page.integrations.extension.description')}
                </p>
              </div>
              <Puzzle className="mt-1 h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
            </div>
            <ul className="list-inside list-disc space-y-1 text-sm text-muted-foreground">
              <li>{t('page.integrations.extension.features.meta')}</li>
              <li>{t('page.integrations.extension.features.assets')}</li>
              <li>{t('page.integrations.extension.features.keywords')}</li>
            </ul>
            <ol className="list-decimal space-y-1 pl-4 text-sm">
              <li>{t('page.integrations.extension.steps.devMode')}</li>
              <li>
                {t('page.integrations.extension.steps.load')}
                {' '}
                <code className="rounded-sm bg-muted px-1.5 py-0.5 text-xs">
                  integrations/browser-extension
                </code>
              </li>
              <li>{t('page.integrations.extension.steps.scan')}</li>
            </ol>
            <p className="text-xs text-muted-foreground">
              {t('page.integrations.extension.readmeHint')}
              {' '}
              <span className="inline-flex items-center gap-1 font-mono text-[11px]">
                README.md
                <ExternalLink className="h-3 w-3" aria-hidden />
              </span>
            </p>
          </div>
        </div>
      </div>
    </>
  )
}
