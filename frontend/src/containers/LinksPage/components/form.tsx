import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useMemo } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import type { CheckInterval } from '@seo/shared'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'

import { toApiError } from '@/api/errors'
import { useLinkCategories } from '@/api/hooks/link-category'
import {
  Button,
  Field,
  FieldError,
  FieldLabel,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui'
import { useActiveProject } from '@/contexts/ActiveProjectContext'
import { linkToFormValues, useLinksPage } from '../context'

const intervals: CheckInterval[] = ['hourly', 'daily', 'weekly', 'manual']
const NONE = '__none__'

const linkFormSchema = z.object({
  projectId: z.string().uuid({ message: 'Выберите проект' }),
  sourceUrl: z.string().url({ message: 'Некорректный URL страницы' }),
  targetUrl: z.string().url({ message: 'Некорректная целевая ссылка' }),
  expectedAnchor: z.string().max(500).optional().or(z.literal('')),
  categoryId: z.string().optional().or(z.literal('')),
  checkInterval: z.enum(['hourly', 'daily', 'weekly', 'manual']),
})

type LinkFormInput = z.input<typeof linkFormSchema>
type LinkFormOutput = z.output<typeof linkFormSchema>

export function LinkForm() {
  const { t } = useTranslation()
  const { isEdit, selected, isSubmitting, submit, closeModal } = useLinksPage()
  const { projectId: activeProjectId } = useActiveProject()

  const form = useForm<LinkFormInput, unknown, LinkFormOutput>({
    resolver: zodResolver(linkFormSchema),
    defaultValues: linkToFormValues(selected, activeProjectId ?? ''),
  })

  const projectId = useWatch({ control: form.control, name: 'projectId' })

  const categories = useLinkCategories({
    projectId: projectId || undefined,
    limit: 100,
  })

  const categoryItems = useMemo(
    () => [
      { label: '—', value: NONE },
      ...(categories.data?.items ?? []).map(c => ({ label: c.name, value: c.id })),
    ],
    [categories.data?.items],
  )

  const intervalItems = useMemo(
    () => intervals.map(i => ({ label: t(`page.links.interval.${i}`), value: i })),
    [t],
  )

  useEffect(() => {
    form.reset(linkToFormValues(selected, activeProjectId ?? ''))
  }, [selected, activeProjectId, form])

  async function onSubmit(values: LinkFormOutput) {
    try {
      await submit({
        projectId: values.projectId,
        sourceUrl: values.sourceUrl,
        targetUrl: values.targetUrl,
        expectedAnchor: values.expectedAnchor ?? '',
        categoryId: values.categoryId ?? '',
        checkInterval: values.checkInterval,
      })
    }
    catch (err) {
      const apiError = toApiError(err)
      for (const [key, message] of Object.entries(apiError.fieldErrors)) {
        form.setError(key as keyof LinkFormInput, { message })
      }
      if (Object.keys(apiError.fieldErrors).length === 0) {
        form.setError('root', { message: apiError.message })
      }
    }
  }

  return (
    <form className="grid gap-4 px-4 pb-4" onSubmit={form.handleSubmit(onSubmit)}>
      <Field data-invalid={Boolean(form.formState.errors.sourceUrl) || undefined}>
        <FieldLabel>{t('page.links.columns.source')}</FieldLabel>
        <Input
          {...form.register('sourceUrl')}
          aria-invalid={Boolean(form.formState.errors.sourceUrl) || undefined}
        />
        <FieldError>{form.formState.errors.sourceUrl?.message}</FieldError>
      </Field>
      <Field data-invalid={Boolean(form.formState.errors.targetUrl) || undefined}>
        <FieldLabel>{t('page.links.columns.target')}</FieldLabel>
        <Input
          {...form.register('targetUrl')}
          aria-invalid={Boolean(form.formState.errors.targetUrl) || undefined}
        />
        <FieldError>{form.formState.errors.targetUrl?.message}</FieldError>
      </Field>
      <Field data-invalid={Boolean(form.formState.errors.expectedAnchor) || undefined}>
        <FieldLabel>Anchor</FieldLabel>
        <Input
          {...form.register('expectedAnchor')}
          aria-invalid={Boolean(form.formState.errors.expectedAnchor) || undefined}
        />
        <FieldError>{form.formState.errors.expectedAnchor?.message}</FieldError>
      </Field>
      <Controller
        control={form.control}
        name="categoryId"
        render={({ field, fieldState }) => (
          <Field data-invalid={Boolean(fieldState.error) || undefined}>
            <FieldLabel>{t('page.links.filter.category')}</FieldLabel>
            <Select
              items={categoryItems}
              value={field.value || NONE}
              onValueChange={value => field.onChange(!value || value === NONE ? '' : value)}
              disabled={!projectId && !isEdit}
              modal={false}
            >
              <SelectTrigger className="w-full" aria-invalid={Boolean(fieldState.error) || undefined}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false}>
                {categoryItems.map(item => (
                  <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldError>{fieldState.error?.message}</FieldError>
          </Field>
        )}
      />
      <Controller
        control={form.control}
        name="checkInterval"
        render={({ field, fieldState }) => (
          <Field data-invalid={Boolean(fieldState.error) || undefined}>
            <FieldLabel>{t('page.links.columns.interval')}</FieldLabel>
            <Select
              items={intervalItems}
              value={field.value}
              onValueChange={(value) => {
                if (!value) return
                field.onChange(value as CheckInterval)
              }}
              modal={false}
            >
              <SelectTrigger className="w-full" aria-invalid={Boolean(fieldState.error) || undefined}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false}>
                {intervalItems.map(item => (
                  <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldError>{fieldState.error?.message}</FieldError>
          </Field>
        )}
      />
      {form.formState.errors.root?.message && (
        <FieldError>{form.formState.errors.root.message}</FieldError>
      )}
      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" onClick={closeModal}>{t('form.cancel')}</Button>
        <Button type="submit" disabled={isSubmitting}>
          {t('form.save')}
        </Button>
      </div>
    </form>
  )
}
