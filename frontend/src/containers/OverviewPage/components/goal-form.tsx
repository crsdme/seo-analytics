import { zodResolver } from '@hookform/resolvers/zod'
import type { GoalKind, GoalMetric, GoalProgressItem } from '@seo/shared'
import { useEffect, useMemo } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'

import { SelectMenu } from '@/components'
import {
  Button,
  Field,
  FieldError,
  FieldLabel,
  Input,
} from '@/components/ui'

const PROJECT_METRICS: GoalMetric[] = [
  'links_live',
  'links_purchase',
  'texts_publish',
  'gsc_clicks',
  'ga_sessions',
]

const schema = z.object({
  kind: z.enum(['checkpoint', 'monthly']),
  metric: z.enum([
    'gsc_clicks',
    'ga_sessions',
    'links_live',
    'links_purchase',
    'texts_publish',
    'page_clicks',
    'page_position',
    'page_sessions',
  ]),
  targetValue: z.coerce.number().positive(),
  title: z.string().max(200).optional(),
})

export type GoalFormValues = z.infer<typeof schema>

export function GoalForm({
  initial,
  submitting,
  onSubmit,
  onCancel,
}: {
  initial?: GoalProgressItem | null
  submitting?: boolean
  onSubmit: (values: GoalFormValues) => void
  onCancel: () => void
}) {
  const { t } = useTranslation()
  const form = useForm<GoalFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      kind: 'checkpoint',
      metric: 'links_live',
      targetValue: 10,
      title: '',
    },
  })

  useEffect(() => {
    if (!initial) {
      form.reset({
        kind: 'checkpoint',
        metric: 'links_live',
        targetValue: 10,
        title: '',
      })
      return
    }
    form.reset({
      kind: initial.kind,
      metric: initial.metric,
      targetValue: initial.targetValue,
      title: initial.title ?? '',
    })
  }, [initial, form])

  const kind = form.watch('kind') as GoalKind
  const metrics = kind === 'monthly'
    ? (['links_purchase', 'texts_publish', 'gsc_clicks', 'ga_sessions'] as GoalMetric[])
    : PROJECT_METRICS.filter(m => m !== 'links_purchase' && m !== 'texts_publish')

  const kindOptions = useMemo(
    () => [
      { value: 'checkpoint', label: t('page.overview.kind.checkpoint') },
      { value: 'monthly', label: t('page.overview.kind.monthly') },
    ],
    [t],
  )

  const metricOptions = useMemo(
    () => metrics.map(m => ({ value: m, label: t(`page.overview.metric.${m}`) })),
    [metrics, t],
  )

  return (
    <form
      className="grid gap-4 px-4 pb-4"
      onSubmit={form.handleSubmit((values) => {
        onSubmit(values)
      })}
    >
      {!initial ? (
        <>
          <Controller
            control={form.control}
            name="kind"
            render={({ field }) => (
              <Field>
                <FieldLabel>{t('page.overview.form.kind')}</FieldLabel>
                <SelectMenu
                  options={kindOptions}
                  value={field.value}
                  onValueChange={(value) => {
                    const next = typeof value === 'string' ? value : 'checkpoint'
                    field.onChange(next)
                    form.setValue(
                      'metric',
                      next === 'monthly' ? 'links_purchase' : 'links_live',
                    )
                  }}
                />
              </Field>
            )}
          />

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
        </>
      ) : null}

      <Field>
        <FieldLabel>{t('page.overview.form.target')}</FieldLabel>
        <Input
          type="number"
          step="any"
          {...form.register('targetValue')}
        />
        <FieldError>{form.formState.errors.targetValue?.message}</FieldError>
      </Field>

      <Field>
        <FieldLabel>{t('page.overview.form.title')}</FieldLabel>
        <Input {...form.register('title')} placeholder={t('page.overview.form.titlePlaceholder')} />
      </Field>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onCancel} disabled={submitting}>
          {t('form.cancel')}
        </Button>
        <Button type="submit" disabled={submitting}>
          {t('form.save')}
        </Button>
      </div>
    </form>
  )
}
