import type { ReactNode } from 'react'
import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'

import { Button, buttonVariants } from '@/components/ui'
import { cn } from '@/utils/lib/utils'

type SetupCalloutProps = {
  title: string
  description?: string
  actionLabel?: string
  actionTo?: string
  onAction?: () => void
  actionDisabled?: boolean
  actionPending?: boolean
  icon?: ReactNode
  className?: string
}

export function SetupCallout({
  title,
  description,
  actionLabel,
  actionTo,
  onAction,
  actionDisabled,
  actionPending,
  icon,
  className,
}: SetupCalloutProps) {
  const showAction = Boolean(actionLabel && (actionTo || onAction))

  const action = !showAction
    ? null
    : actionTo
      ? (
          <Link
            to={actionTo}
            className={cn(
              buttonVariants({ variant: 'default' }),
              'shrink-0 self-start sm:self-center',
            )}
          >
            {actionLabel}
            <ArrowRight />
          </Link>
        )
      : (
          <Button
            className="shrink-0 self-start sm:self-center"
            onClick={onAction}
            disabled={actionDisabled || actionPending}
          >
            {actionLabel}
            <ArrowRight />
          </Button>
        )

  return (
    <div
      className={cn(
        'flex flex-col gap-4 rounded-lg border border-amber-500/30 bg-amber-500/5 p-6 sm:flex-row sm:items-center sm:justify-between',
        className,
      )}
    >
      <div className="flex min-w-0 gap-3">
        {icon && (
          <div className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-400">
            {icon}
          </div>
        )}
        <div className="min-w-0">
          <p className="text-base font-semibold tracking-tight">{title}</p>
          {description && (
            <p className="mt-1 text-sm text-muted-foreground">{description}</p>
          )}
        </div>
      </div>
      {action}
    </div>
  )
}
