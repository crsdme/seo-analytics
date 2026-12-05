import { Helmet } from 'react-helmet-async'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'

import {
  useMarkNotificationsRead,
  useNotifications,
} from '@/api/hooks/notification'
import { PermissionGate } from '@/components'
import { Button } from '@/components/ui'
import { cn } from 'cn'

export default function NotificationsPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [page, setPage] = useState(1)
  const query = useNotifications({ page, limit: 30, unreadOnly })
  const markRead = useMarkNotificationsRead()

  const items = query.data?.items ?? []
  const totalPages = query.data?.meta.totalPages ?? 1

  return (
    <PermissionGate permission="notification.get" fallback={<p className="text-sm text-muted-foreground">{t('form.loading')}</p>}>
      <Helmet>
        <title>{t('page.notifications.title')}</title>
      </Helmet>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-semibold">{t('page.notifications.title')}</h1>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant={unreadOnly ? 'default' : 'outline'}
            size="sm"
            onClick={() => {
              setUnreadOnly(v => !v)
              setPage(1)
            }}
          >
            {unreadOnly ? t('page.notifications.unreadOnly') : t('page.notifications.all')}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={markRead.isPending}
            onClick={() => markRead.mutate({ all: true })}
          >
            {t('page.notifications.markAllRead')}
          </Button>
        </div>
      </div>

      {items.length === 0
        ? (
            <p className="text-sm text-muted-foreground">{t('page.notifications.empty')}</p>
          )
        : (
            <div className="divide-y rounded-lg border">
              {items.map(item => (
                <button
                  key={item.id}
                  type="button"
                  className={cn(
                    'flex w-full flex-col gap-1 px-4 py-3 text-left hover:bg-muted/40',
                    !item.readAt && 'bg-muted/20',
                  )}
                  onClick={async () => {
                    if (!item.readAt) {
                      try {
                        await markRead.mutateAsync({ ids: [item.id] })
                      }
                      catch { /* ignore */ }
                    }
                    navigate(item.href)
                  }}
                >
                  <span className="font-medium">{item.title}</span>
                  {item.body && <span className="text-sm text-muted-foreground">{item.body}</span>}
                  <span className="text-xs text-muted-foreground">
                    {t(`notification.type.${item.type}`, { defaultValue: item.type })}
                    {' · '}
                    {new Date(item.createdAt).toLocaleString()}
                  </span>
                </button>
              ))}
            </div>
          )}

      {totalPages > 1 && (
        <div className="mt-4 flex items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage(p => Math.max(1, p - 1))}
          >
            ‹
          </Button>
          <span className="text-sm text-muted-foreground">
            {page}
            /
            {totalPages}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
          >
            ›
          </Button>
        </div>
      )}
    </PermissionGate>
  )
}
