import { useTranslation } from 'react-i18next'

import { Badge } from './badge'
import { cn } from '@/utils/lib/utils'

const STATUS_CLASS: Record<string, string> = {
  indexed: 'border-emerald-500/25 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400',
  not_indexed: 'border-amber-500/25 bg-amber-500/15 text-amber-700 dark:text-amber-400',
  excluded: 'border-orange-500/25 bg-orange-500/15 text-orange-700 dark:text-orange-400',
  error: 'border-destructive/25 bg-destructive/10 text-destructive',
  unknown: 'border-border bg-muted text-muted-foreground',
}

export function GscStatusBadge({ status }: { status: string }) {
  const { t } = useTranslation()

  return (
    <Badge
      variant="outline"
      className={cn('font-medium', STATUS_CLASS[status] ?? STATUS_CLASS.unknown)}
    >
      {t(`page.links.gscStatus.${status}`, { defaultValue: status })}
    </Badge>
  )
}
