import type { TFunction } from 'i18next'
import type { NavigateFunction } from 'react-router-dom'
import { toast } from 'sonner'

const TOAST_ID = 'google-auth-expired'

export function isGoogleAuthExpiredError(error: string | null | undefined): boolean {
  const msg = (error ?? '').toLowerCase()
  return msg.includes('google auth expired')
    || msg.includes('invalid_grant')
    || msg.includes('reconnect in integrations')
}

export function dismissGoogleAuthExpiredToast() {
  toast.dismiss(TOAST_ID)
}

/** Clear actionable toast: why sync failed + button to Integrations. */
export function toastGoogleAuthExpired(
  t: TFunction,
  navigate: NavigateFunction,
  opts?: { titleKey?: string },
) {
  toast.error(t(opts?.titleKey ?? 'google.authExpired.title'), {
    id: TOAST_ID,
    description: t('google.authExpired.description'),
    duration: 15000,
    action: {
      label: t('google.authExpired.action'),
      onClick: () => {
        navigate('/settings/integrations')
      },
    },
  })
}
