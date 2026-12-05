import { NOTIFICATION_TYPES, type NotificationType } from '@seo/shared'
import { Helmet } from 'react-helmet-async'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import {
  useEditNotificationPrefs,
  useNotificationPrefs,
} from '@/api/hooks/notification'
import { PermissionGate } from '@/components'
import { Button, Checkbox, Field, FieldLabel } from '@/components/ui'

export default function NotificationSettingsPage() {
  const { t } = useTranslation()
  const prefs = useNotificationPrefs(true)
  const edit = useEditNotificationPrefs()
  const [local, setLocal] = useState<Record<NotificationType, boolean> | null>(null)

  useEffect(() => {
    if (!prefs.data?.items) return
    const next = Object.fromEntries(
      NOTIFICATION_TYPES.map(type => [type, true]),
    ) as Record<NotificationType, boolean>
    for (const item of prefs.data.items) next[item.type] = item.enabled
    setLocal(next)
  }, [prefs.data?.items])

  async function save() {
    if (!local) return
    try {
      await edit.mutateAsync({
        items: NOTIFICATION_TYPES.map(type => ({ type, enabled: local[type] })),
      })
      toast.success(t('toast.updated'))
    }
    catch {
      toast.error(t('toast.error'))
    }
  }

  return (
    <PermissionGate permission={['notification.get', 'notification.edit']}>
      <Helmet>
        <title>{t('page.notificationSettings.title')}</title>
      </Helmet>
      <div className="mb-4 max-w-xl">
        <h1 className="text-xl font-semibold">{t('page.notificationSettings.title')}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t('page.notificationSettings.description')}
        </p>
      </div>

      {!local
        ? <p className="text-sm text-muted-foreground">{t('form.loading')}</p>
        : (
            <div className="max-w-xl space-y-3 rounded-lg border p-4">
              {NOTIFICATION_TYPES.map(type => (
                <Field key={type} orientation="horizontal">
                  <Checkbox
                    checked={local[type]}
                    onCheckedChange={value => setLocal(prev => prev
                      ? { ...prev, [type]: !!value }
                      : prev)}
                  />
                  <FieldLabel>
                    {t(`notification.type.${type}`, { defaultValue: type })}
                  </FieldLabel>
                </Field>
              ))}
              <div className="flex justify-end pt-2">
                <PermissionGate permission="notification.edit">
                  <Button type="button" disabled={edit.isPending} onClick={() => void save()}>
                    {t('form.save')}
                  </Button>
                </PermissionGate>
              </div>
            </div>
          )}
    </PermissionGate>
  )
}
