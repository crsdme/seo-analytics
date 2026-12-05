import { useTranslation } from 'react-i18next'

import { Badge } from './badge'
import { cn } from '@/utils/lib/utils'

export function StatusBadge({ status }: { status: string }) {
  const { t } = useTranslation()

  return (
    <Badge
      variant={status === 'error' ? 'destructive' : 'secondary'}
      className={cn(
        status === 'ok' && 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400',
        (status === 'missing' || status === 'anchor_mismatch')
          && 'bg-amber-500/15 text-amber-700 dark:text-amber-400',
        status === 'checking'
          && 'bg-sky-500/15 text-sky-700 dark:text-sky-400',
      )}
    >
      {t(`page.links.status.${status}`, { defaultValue: status })}
    </Badge>
  )
}
