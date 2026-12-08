import type { GoalProgressItem } from '@seo/shared'
import { Pencil, Plus, Target, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Helmet } from 'react-helmet-async'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { toApiError } from '@/api/errors'
import {
  useCreateGoal,
  useEditGoal,
  useGoalsProgress,
  useRemoveGoals,
} from '@/api/hooks/goal'
import { ActiveProjectEmptyState, PermissionGate } from '@/components'
import {
  Badge,
  Button,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui'
import { useActiveProject } from '@/contexts/ActiveProjectContext'
import { formatGoalNumber } from '@/utils/lib/goal-format'
import { cn } from '@/utils/lib/utils'
import { GoalForm, type GoalFormValues } from './components/goal-form'
import { PageGoalsSection } from './components/page-goals-section'
import { ReportsSection } from './components/reports-section'

function statusBadgeClass(status: GoalProgressItem['status']) {
  switch (status) {
    case 'achieved':
      return 'border-emerald-500/25 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
    case 'at_risk':
      return 'border-amber-500/25 bg-amber-500/10 text-amber-900 dark:text-amber-300'
    case 'missed':
      return 'border-destructive/25 bg-destructive/10 text-destructive'
    default:
      return 'border-border bg-muted/40 text-muted-foreground'
  }
}

function barClass(status: GoalProgressItem['status']) {
  switch (status) {
    case 'achieved':
      return 'bg-emerald-600/80 dark:bg-emerald-400/80'
    case 'at_risk':
      return 'bg-amber-600/80 dark:bg-amber-400/80'
    case 'missed':
      return 'bg-destructive/80'
    default:
      return 'bg-foreground/55'
  }
}

function GoalCard({
  item,
  onEdit,
  onRemove,
}: {
  item: GoalProgressItem
  onEdit: () => void
  onRemove: () => void
}) {
  const { t } = useTranslation()
  const pct = Math.round(item.ratio * 100)
  const label = item.title || t(`page.overview.metric.${item.metric}`)

  return (
    <div className="rounded-sm border border-border/80 bg-background px-3.5 py-3.5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 space-y-1.5">
          <div className="truncate text-sm font-medium text-foreground">{label}</div>
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="outline" className="font-normal text-muted-foreground">
              {t(`page.overview.kind.${item.kind}`)}
            </Badge>
            <Badge variant="outline" className={cn('font-normal', statusBadgeClass(item.status))}>
              {t(`page.overview.status.${item.status}`)}
            </Badge>
            {item.daysLeft !== null ? (
              <span className="text-xs text-muted-foreground">
                {t('page.overview.daysLeft', { count: item.daysLeft })}
              </span>
            ) : null}
          </div>
        </div>
        <div className="flex shrink-0 gap-0.5 text-muted-foreground">
          <PermissionGate permission="goal.edit">
            <Button size="icon-sm" variant="ghost" onClick={onEdit} aria-label={t('table.edit')}>
              <Pencil className="size-3.5" />
            </Button>
          </PermissionGate>
          <PermissionGate permission="goal.remove">
            <Button size="icon-sm" variant="ghost" onClick={onRemove} aria-label={t('table.delete')}>
              <Trash2 className="size-3.5" />
            </Button>
          </PermissionGate>
        </div>
      </div>
      <div className="mt-3 flex items-baseline gap-2">
        <span className="text-2xl font-semibold tabular-nums tracking-tight">
          {formatGoalNumber(item.current, item.metric)}
        </span>
        <span className="text-sm text-muted-foreground tabular-nums">
          / {formatGoalNumber(item.targetValue, item.metric)}
        </span>
        <span className="ml-auto text-sm tabular-nums text-muted-foreground">{pct}%</span>
      </div>
      <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-muted">
        <div
          className={cn('h-full rounded-full transition-[width]', barClass(item.status))}
          style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
        />
      </div>
    </div>
  )
}

export function OverviewPage() {
  const { t } = useTranslation()
  const { projectId } = useActiveProject()
  const progress = useGoalsProgress({ projectId }, { enabled: Boolean(projectId) })
  const pageProgress = useGoalsProgress(
    { projectId, scopeType: 'site_page' },
    { enabled: Boolean(projectId) },
  )
  const createGoal = useCreateGoal()
  const editGoal = useEditGoal()
  const removeGoals = useRemoveGoals()

  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<GoalProgressItem | null>(null)

  const items = progress.data?.items ?? []
  const checkpoints = useMemo(() => items.filter(i => i.kind === 'checkpoint'), [items])
  const monthly = useMemo(() => items.filter(i => i.kind === 'monthly'), [items])
  const pageItems = pageProgress.data?.items ?? []

  const submitting = createGoal.isPending || editGoal.isPending

  async function handleSubmit(values: GoalFormValues) {
    if (!projectId) return
    try {
      if (editing) {
        await editGoal.mutateAsync({
          id: editing.id,
          targetValue: values.targetValue,
          title: values.title?.trim() ? values.title.trim() : null,
        })
        toast.success(t('page.overview.toast.updated'))
      }
      else {
        await createGoal.mutateAsync({
          projectId,
          kind: values.kind,
          metric: values.metric,
          scopeType: 'project',
          targetValue: values.targetValue,
          title: values.title?.trim() ? values.title.trim() : null,
        })
        toast.success(t('page.overview.toast.created'))
      }
      setOpen(false)
      setEditing(null)
    }
    catch (err) {
      toast.error(toApiError(err).message)
    }
  }

  async function handleRemove(id: string) {
    try {
      await removeGoals.mutateAsync([id])
      toast.success(t('page.overview.toast.removed'))
    }
    catch (err) {
      toast.error(toApiError(err).message)
    }
  }

  if (!projectId) {
    return (
      <>
        <Helmet><title>{t('page.overview.title')}</title></Helmet>
        <ActiveProjectEmptyState />
      </>
    )
  }

  return (
    <div className="space-y-6">
      <Helmet><title>{t('page.overview.title')}</title></Helmet>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <Target className="size-6" />
            {t('page.overview.title')}
          </h1>
          <p className="text-muted-foreground">{t('page.overview.description')}</p>
        </div>
        <PermissionGate permission={['goal.create', 'goal.edit']}>
          <Sheet
            open={open}
            onOpenChange={(next) => {
              setOpen(next)
              if (!next) setEditing(null)
            }}
          >
            <PermissionGate permission="goal.create">
              <Button
                onClick={() => {
                  setEditing(null)
                  setOpen(true)
                }}
              >
                <Plus />
                {t('page.overview.create')}
              </Button>
            </PermissionGate>
            <SheetContent className="w-full overflow-y-auto sm:max-w-xl" side="right">
              <SheetHeader>
                <SheetTitle>
                  {editing ? t('page.overview.form.editTitle') : t('page.overview.form.createTitle')}
                </SheetTitle>
                <SheetDescription>
                  {editing
                    ? t('page.overview.form.editDescription')
                    : t('page.overview.form.createDescription')}
                </SheetDescription>
              </SheetHeader>
              <GoalForm
                initial={editing}
                submitting={submitting}
                onCancel={() => {
                  setOpen(false)
                  setEditing(null)
                }}
                onSubmit={values => void handleSubmit(values)}
              />
            </SheetContent>
          </Sheet>
        </PermissionGate>
      </div>

      {progress.isLoading ? (
        <div className="text-sm text-muted-foreground">{t('form.loading')}</div>
      ) : null}

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">{t('page.overview.checkpoints')}</h2>
        {checkpoints.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('page.overview.emptyCheckpoints')}</p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {checkpoints.map(item => (
              <GoalCard
                key={item.id}
                item={item}
                onEdit={() => {
                  setEditing(item)
                  setOpen(true)
                }}
                onRemove={() => void handleRemove(item.id)}
              />
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">{t('page.overview.monthly')}</h2>
        {monthly.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('page.overview.emptyMonthly')}</p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {monthly.map(item => (
              <GoalCard
                key={item.id}
                item={item}
                onEdit={() => {
                  setEditing(item)
                  setOpen(true)
                }}
                onRemove={() => void handleRemove(item.id)}
              />
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">{t('page.overview.pageGoals')}</h2>
        {pageProgress.isLoading ? (
          <p className="text-sm text-muted-foreground">{t('form.loading')}</p>
        ) : (
          <PageGoalsSection items={pageItems} />
        )}
      </section>

      <ReportsSection projectId={projectId} />
    </div>
  )
}
