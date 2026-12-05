import type { NotificationDTO } from '@seo/shared'
import { Bell, CheckCheck, Settings } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router-dom'
import { cn } from 'cn'

import {
  useMarkNotificationsRead,
  useNotifications,
  useUnreadNotificationCount,
} from '@/api/hooks/notification'
import { PermissionGate } from '@/components'
import {
  Button,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui'
import { useAuth } from '@/contexts/AuthContext'
import { hasPermission } from '@/utils/helpers/permission'

function formatTime(iso: string) {
  try {
    return new Date(iso).toLocaleString()
  }
  catch {
    return iso
  }
}

export function NotificationBell() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { isAuthenticated, user } = useAuth()
  const canGet = isAuthenticated && hasPermission(user?.permissions ?? [], 'notification.get')
  const unread = useUnreadNotificationCount(canGet)
  const list = useNotifications({ page: 1, limit: 20 }, canGet)
  const markRead = useMarkNotificationsRead()

  const count = unread.data?.count ?? 0
  const items = list.data?.items ?? []

  async function openItem(item: NotificationDTO) {
    if (!item.readAt) {
      try {
        await markRead.mutateAsync({ ids: [item.id] })
      }
      catch {
        // still navigate
      }
    }
    navigate(item.href)
  }

  if (!canGet) return null

  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button variant="ghost" size="icon" className="relative" aria-label={t('nav.notifications')}>
            <Bell className="h-4 w-4" />
            {count > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-medium text-destructive-foreground">
                {count > 99 ? '99+' : count}
              </span>
            )}
          </Button>
        }
      />
      <PopoverContent align="end" className="w-96 p-0">
        <div className="flex items-center justify-between border-b px-3 py-2">
          <p className="text-sm font-medium">{t('nav.notifications')}</p>
          <div className="flex items-center gap-1">
            <PermissionGate permission="notification.edit">
              <Link
                to="/settings/notifications"
                title={t('notification.bell.settings')}
                className="inline-flex size-8 items-center justify-center rounded-lg hover:bg-muted"
              >
                <Settings className="h-4 w-4" />
              </Link>
            </PermissionGate>
            {count > 0 && (
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                title={t('notification.bell.markAll')}
                disabled={markRead.isPending}
                onClick={() => markRead.mutate({ all: true })}
              >
                <CheckCheck className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
        <div className="max-h-80 overflow-y-auto">
          {items.length === 0
            ? (
                <p className="px-3 py-6 text-center text-sm text-muted-foreground">
                  {t('notification.bell.empty')}
                </p>
              )
            : items.map(item => (
                <button
                  key={item.id}
                  type="button"
                  className={cn(
                    'flex w-full flex-col gap-0.5 border-b px-3 py-2.5 text-left hover:bg-muted/50',
                    !item.readAt && 'bg-muted/30',
                  )}
                  onClick={() => void openItem(item)}
                >
                  <span className="text-sm font-medium">{item.title}</span>
                  {item.body && (
                    <span className="truncate text-xs text-muted-foreground">{item.body}</span>
                  )}
                  <span className="text-[11px] text-muted-foreground">
                    {t(`notification.type.${item.type}`, { defaultValue: item.type })}
                    {' · '}
                    {formatTime(item.createdAt)}
                  </span>
                </button>
              ))}
        </div>
        <div className="border-t px-3 py-2">
          <Link
            to="/notifications"
            className="flex h-8 w-full items-center justify-center rounded-lg text-sm hover:bg-muted"
          >
            {t('notification.bell.viewAll')}
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  )
}
