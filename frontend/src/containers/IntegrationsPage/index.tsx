import { useQueryClient } from '@tanstack/react-query'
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
import { Button } from '@/components/ui'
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

        <PermissionGate permission={['integration.google', 'other.admin']}>
          <div className="max-w-xl space-y-4 rounded-sm border p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold">{t('page.integrations.google.title')}</h2>
                <p className="text-sm text-muted-foreground">
                  {t('page.integrations.google.description')}
                </p>
              </div>
              <Button onClick={() => void onConnect()} disabled={connect.isPending}>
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
      </div>
    </>
  )
}
