import type { LinkStatus } from '@seo/shared'
import {
  AlertTriangle,
  CheckCircle2,
  CircleHelp,
  Link2Off,
  LoaderCircle,
  TextCursorInput,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { useLinksSummary } from '@/api/hooks/link'
import { Button } from '@/components/ui'
import { cn } from '@/utils/lib/utils'

const ITEMS = [
  {
    key: 'unknown' as const,
    status: 'unknown' as LinkStatus,
    icon: CircleHelp,
    className: 'border-muted-foreground/25 bg-muted/40 text-muted-foreground',
  },
  {
    key: 'missing' as const,
    status: 'missing' as LinkStatus,
    icon: Link2Off,
    className: 'border-amber-500/25 bg-amber-500/10 text-amber-800 dark:text-amber-300',
  },
  {
    key: 'error' as const,
    status: 'error' as LinkStatus,
    icon: AlertTriangle,
    className: 'border-destructive/25 bg-destructive/10 text-destructive',
  },
  {
    key: 'anchorMismatch' as const,
    status: 'anchor_mismatch' as LinkStatus,
    icon: TextCursorInput,
    className: 'border-orange-500/25 bg-orange-500/10 text-orange-800 dark:text-orange-300',
  },
  {
    key: 'ok' as const,
    status: 'ok' as LinkStatus,
    icon: CheckCircle2,
    className: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300',
  },
  {
    key: 'checking' as const,
    status: 'checking' as LinkStatus,
    icon: LoaderCircle,
    className: 'border-sky-500/25 bg-sky-500/10 text-sky-800 dark:text-sky-300',
  },
]

export function SummaryStrip({
  projectId,
  period,
  onPeriodChange,
  status,
  onStatusChange,
}: {
  projectId?: string
  period: '7d' | '30d'
  onPeriodChange: (period: '7d' | '30d') => void
  status?: LinkStatus
  onStatusChange: (status?: LinkStatus) => void
}) {
  const { t } = useTranslation()
  const summary = useLinksSummary({ period, projectId })
  const data = summary.data

  const values = {
    unknown: data?.unknown ?? 0,
    missing: data?.missing ?? 0,
    error: data?.error ?? 0,
    anchorMismatch: data?.anchorMismatch ?? 0,
    ok: data?.ok ?? 0,
    checking: data?.checking ?? 0,
  }

  return (
    <div className="mt-4 flex flex-wrap items-center gap-3">
      <div className="flex flex-wrap gap-2">
        {ITEMS.map((item) => {
          const Icon = item.icon
          const active = status === item.status
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => onStatusChange(active ? undefined : item.status)}
              aria-pressed={active}
              className={cn(
                'inline-flex items-center gap-2 rounded-md border px-2.5 py-1.5 text-sm transition-shadow',
                item.className,
                active
                  ? 'ring-2 ring-ring ring-offset-1 ring-offset-background'
                  : 'hover:opacity-90',
              )}
            >
              <Icon className={cn('size-3.5 shrink-0', item.key === 'checking' && values.checking > 0 && 'animate-spin')} />
              <span className="text-muted-foreground">
                {t(`page.links.summary.${item.key}`)}
              </span>
              <span className="font-semibold tabular-nums text-foreground">
                {values[item.key]}
              </span>
            </button>
          )
        })}
      </div>
      <div className="flex gap-1">
        <Button
          size="sm"
          variant={period === '7d' ? 'default' : 'outline'}
          onClick={() => onPeriodChange('7d')}
        >
          {t('page.links.period.7d')}
        </Button>
        <Button
          size="sm"
          variant={period === '30d' ? 'default' : 'outline'}
          onClick={() => onPeriodChange('30d')}
        >
          {t('page.links.period.30d')}
        </Button>
      </div>
    </div>
  )
}
