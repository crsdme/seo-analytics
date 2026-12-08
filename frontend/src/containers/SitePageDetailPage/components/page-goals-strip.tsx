import type { GoalMetric, GoalProgressItem } from '@seo/shared'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useForm } from 'react-hook-form'

import { toApiError } from '@/api/errors'
import {
  useCreateGoal,
  useEditGoal,
  useGoalsProgress,
  useRemoveGoals,
} from '@/api/hooks/goal'
import { PermissionGate, SelectMenu } from '@/components'
import {
  Badge,
  Button,
  Field,
  FieldError,
  FieldLabel,
  Input,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui'
import { comparePageGoalMetrics, formatGoalNumber, PAGE_GOAL_METRIC_ORDER } from '@/utils/lib/goal-format'
import { cn } from '@/utils/lib/utils'

const PAGE_METRICS: GoalMetric[] = PAGE_GOAL_METRIC_ORDER

const schema = z.object({
  metric: z.enum(['page_clicks', 'page_position', 'page_sessions']),
  targetValue: z.coerce.number().positive(),
  title: z.string().max(200).optional(),
})

type FormValues = z.infer<typeof schema>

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

export function PageGoalsStrip({
  projectId,
  sitePageId,
}: {
  projectId: string
  sitePageId: string
}) {
  const { t } = useTranslation()
  const progress = useGoalsProgress(
    { projectId, sitePageId },
    { enabled: Boolean(projectId && sitePageId) },
  )
  const createGoal = useCreateGoal()
  const editGoal = useEditGoal()
  const removeGoals = useRemoveGoals()

  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<GoalProgressItem | null>(null)

  const items = useMemo(
    () => (progress.data?.items ?? [])
      .filter(i => i.scopeType === 'site_page')
      .slice()
      .sort((a, b) => comparePageGoalMetrics(a.metric, b.metric)),
    [progress.data?.items],
  )
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { metric: 'page_clicks', targetValue: 100, title: '' },
  })

  const metricOptions = useMemo(
    () => PAGE_METRICS.map(m => ({ value: m, label: t(`page.overview.metric.${m}`) })),
    [t],
  )

  function openCreate() {
    setEditing(null)
    form.reset({ metric: 'page_clicks', targetValue: 100, title: '' })
    setOpen(true)
  }

  function openEdit(item: GoalProgressItem) {
    setEditing(item)
    form.reset({
      metric: item.metric as FormValues['metric'],
      targetValue: item.targetValue,
      title: item.title ?? '',
    })
    setOpen(true)
  }

  async function onSubmit(values: FormValues) {
    try {
      if (editing) {
        await editGoal.mutateAsync({
          id: editing.id,
          targetValue: values.targetValue,
          title: values.title?.trim() ? values.title.trim() : null,
        })
        toast.success(t('page.sitePageDetail.goals.toast.updated'))
      }
      else {
        await createGoal.mutateAsync({
          projectId,
          kind: 'checkpoint',
          metric: values.metric,
          scopeType: 'site_page',
          scopeId: sitePageId,
          targetValue: values.targetValue,
          title: values.title?.trim() ? values.title.trim() : null,
        })
        toast.success(t('page.sitePageDetail.goals.toast.created'))
      }
      setOpen(false)
      setEditing(null)
    }
    catch (err) {
      toast.error(toApiError(err).message)
    }
  }

  async function onRemove(id: string) {
    try {
      await removeGoals.mutateAsync([id])
      toast.success(t('page.sitePageDetail.goals.toast.removed'))
    }
    catch (err) {
      toast.error(toApiError(err).message)
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-medium">{t('page.sitePageDetail.goals.title')}</h2>
        <PermissionGate permission="goal.create">
          <Sheet
            open={open}
            onOpenChange={(next) => {
              setOpen(next)
              if (!next) setEditing(null)
            }}
          >
            <Button size="sm" variant="outline" onClick={openCreate}>
              <Plus className="size-3.5" />
              {t('page.sitePageDetail.goals.create')}
            </Button>
            <SheetContent className="w-full overflow-y-auto sm:max-w-xl" side="right">
              <SheetHeader>
                <SheetTitle>{t('page.sitePageDetail.goals.formTitle')}</SheetTitle>
                <SheetDescription>{t('page.sitePageDetail.goals.formDescription')}</SheetDescription>
              </SheetHeader>
              <form className="grid gap-4 px-4 pb-4" onSubmit={form.handleSubmit(v => void onSubmit(v))}>
                {!editing ? (
                  <Controller
                    control={form.control}
                    name="metric"
                    render={({ field }) => (
                      <Field>
                        <FieldLabel>{t('page.overview.form.metric')}</FieldLabel>
                        <SelectMenu
                          options={metricOptions}
                          value={field.value}
                          onValueChange={value => field.onChange(typeof value === 'string' ? value : field.value)}
                        />
                      </Field>
                    )}
                  />
                ) : null}
                <Field>
                  <FieldLabel>{t('page.overview.form.target')}</FieldLabel>
                  <Input type="number" step="any" {...form.register('targetValue')} />
                  <FieldError>{form.formState.errors.targetValue?.message}</FieldError>
                </Field>
                <Field>
                  <FieldLabel>{t('page.overview.form.title')}</FieldLabel>
                  <Input {...form.register('title')} placeholder={t('page.overview.form.titlePlaceholder')} />
                </Field>
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                    {t('form.cancel')}
                  </Button>
                  <Button type="submit" disabled={createGoal.isPending || editGoal.isPending}>
                    {t('form.save')}
                  </Button>
                </div>
              </form>
            </SheetContent>
          </Sheet>
        </PermissionGate>
      </div>

      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('page.sitePageDetail.goals.empty')}</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-3">
          {items.map((item) => {
            const pct = Math.round(item.ratio * 100)
            const label = item.title || t(`page.overview.metric.${item.metric}`)
            return (
              <div
                key={item.id}
                className="rounded-sm border border-border/80 bg-background px-3.5 py-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1.5">
                    <div className="truncate text-sm font-medium text-foreground">{label}</div>
                    <Badge
                      variant="outline"
                      className={cn('font-normal', statusBadgeClass(item.status))}
                    >
                      {t(`page.overview.status.${item.status}`)}
                    </Badge>
                  </div>
                  <div className="flex shrink-0 gap-0.5 text-muted-foreground">
                    <PermissionGate permission="goal.edit">
                      <Button size="icon-sm" variant="ghost" onClick={() => openEdit(item)}>
                        <Pencil className="size-3.5" />
                      </Button>
                    </PermissionGate>
                    <PermissionGate permission="goal.remove">
                      <Button size="icon-sm" variant="ghost" onClick={() => void onRemove(item.id)}>
                        <Trash2 className="size-3.5" />
                      </Button>
                    </PermissionGate>
                  </div>
                </div>
                <div className="mt-3 flex items-baseline gap-1.5">
                  <span className="text-xl font-semibold tabular-nums tracking-tight">
                    {formatGoalNumber(item.current, item.metric)}
                  </span>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    / {formatGoalNumber(item.targetValue, item.metric)}
                  </span>
                  <span className="ml-auto text-xs tabular-nums text-muted-foreground">{pct}%</span>
                </div>
                <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-muted">
                  <div
                    className={cn('h-full rounded-full transition-[width]', barClass(item.status))}
                    style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                  />
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
