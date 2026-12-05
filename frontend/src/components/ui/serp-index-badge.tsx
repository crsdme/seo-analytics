import { useTranslation } from 'react-i18next'

import { Badge } from './badge'
import { cn } from '@/utils/lib/utils'

const STATUS_CLASS: Record<string, string> = {
  found: 'border-emerald-500/25 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400',
  not_found: 'border-amber-500/25 bg-amber-500/15 text-amber-700 dark:text-amber-400',
  blocked: 'border-orange-500/25 bg-orange-500/15 text-orange-700 dark:text-orange-400',
  error: 'border-destructive/25 bg-destructive/10 text-destructive',
  checking: 'border-border bg-muted text-muted-foreground',
}

export function SerpIndexBadge({ status }: { status: string }) {
  const { t } = useTranslation()

  return (
    <Badge
      variant="outline"
      className={cn('font-medium', STATUS_CLASS[status] ?? STATUS_CLASS.checking)}
    >
      {t(`page.links.serpStatus.${status}`, { defaultValue: status })}
    </Badge>
  )
}
