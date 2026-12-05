import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useMemo } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'

import { toApiError } from '@/api/errors'
import { useKeywordSegments } from '@/api/hooks/keyword-segment'
import { useLanguages } from '@/api/hooks/language'
import { SelectMenu } from '@/components'
import {
  Button,
  ColorBadge,
  Field,
  FieldError,
  FieldLabel,
  Input,
} from '@/components/ui'
import { useActiveProject } from '@/contexts/ActiveProjectContext'
import { useKeywordsPage } from '../context'

const keywordFormSchema = z.object({
  projectId: z.string().uuid({ message: 'Выберите проект' }),
  phrase: z.string().min(1, { message: 'Укажите ключ' }).max(500),
  locale: z.string().max(16),
  frequency: z.string(),
  segmentIds: z.array(z.string().uuid()),
  priority: z.string(),
})

type KeywordFormValues = z.infer<typeof keywordFormSchema>

export function KeywordForm() {
  const { t } = useTranslation()
  const { selected, isSubmitting, submit, closeModal } = useKeywordsPage()
  const { projectId: activeProjectId } = useActiveProject()
  const languages = useLanguages({ limit: 100 })

  const localeOptions = useMemo(
    () => (languages.data?.items ?? [])
      .filter(lang => lang.active)
      .map(lang => ({
        value: lang.code,
        label: `${lang.name} (${lang.code})`,
      })),
    [languages.data?.items],
  )

  const form = useForm<KeywordFormValues>({
    resolver: zodResolver(keywordFormSchema),
    defaultValues: {
      projectId: '',
      phrase: '',
      locale: '',
      frequency: '',
      segmentIds: [],
      priority: '0',
    },
  })

  const projectId = useWatch({ control: form.control, name: 'projectId' })
  const segments = useKeywordSegments(
    { projectId, limit: 100 },
    { enabled: Boolean(projectId) },
  )
  const segmentOptions = useMemo(
    () => (segments.data?.items ?? []).map(s => ({ label: s.name, value: s.id })),
    [segments.data?.items],
  )
  const segmentsById = useMemo(
    () => new Map((segments.data?.items ?? []).map(s => [s.id, s])),
    [segments.data?.items],
  )

  useEffect(() => {
    form.reset({
      projectId: selected?.projectId ?? activeProjectId ?? '',
      phrase: selected?.phrase ?? '',
      locale: selected?.locale ?? '',
      frequency: selected?.frequency == null ? '' : String(selected.frequency),
      segmentIds: selected?.segments?.map(s => s.id) ?? [],
      priority: String(selected?.priority ?? 0),
    })
  }, [selected, activeProjectId, form])

  async function onSubmit(values: KeywordFormValues) {
    try {
      await submit(values)
    }
    catch (err) {
      const apiError = toApiError(err)
      for (const [key, message] of Object.entries(apiError.fieldErrors)) {
        form.setError(key as keyof KeywordFormValues, { message })
      }
      if (Object.keys(apiError.fieldErrors).length === 0) {
        form.setError('root', { message: apiError.message })
      }
    }
  }

  return (
    <form className="grid gap-4 px-4 pb-4" onSubmit={form.handleSubmit(onSubmit)}>
      <Field data-invalid={Boolean(form.formState.errors.phrase) || undefined}>
        <FieldLabel>{t('page.keywords.columns.phrase')}</FieldLabel>
        <Input
          {...form.register('phrase')}
          aria-invalid={Boolean(form.formState.errors.phrase) || undefined}
        />
        <FieldError>{form.formState.errors.phrase?.message}</FieldError>
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Controller
          control={form.control}
          name="locale"
          render={({ field, fieldState }) => (
            <Field data-invalid={Boolean(fieldState.error) || undefined}>
              <FieldLabel>{t('page.keywords.columns.locale')}</FieldLabel>
              <SelectMenu
                options={localeOptions}
                value={field.value || null}
                onValueChange={value => field.onChange(typeof value === 'string' ? value : '')}
                isSearch
                clearable
                placeholder={t('page.keywords.form.localePlaceholder')}
                disabled={languages.isLoading}
              />
              <FieldError>{fieldState.error?.message}</FieldError>
            </Field>
          )}
        />
        <Field>
          <FieldLabel>{t('page.keywords.columns.frequency')}</FieldLabel>
          <Input type="number" min={0} {...form.register('frequency')} />
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Controller
          control={form.control}
          name="segmentIds"
          render={({ field, fieldState }) => (
            <Field data-invalid={Boolean(fieldState.error) || undefined}>
              <FieldLabel>{t('page.keywords.columns.segment')}</FieldLabel>
              <SelectMenu
                options={segmentOptions}
                value={field.value}
                onValueChange={(value) => {
                  field.onChange(Array.isArray(value) ? value : value ? [value] : [])
                }}
                isSearch
                isMulti
                disabled={!projectId}
                placeholder={t('page.keywords.form.segmentsPlaceholder')}
                renderOption={(option) => {
                  const segment = segmentsById.get(option.value)
                  return segment
                    ? <ColorBadge color={segment.color}>{segment.name}</ColorBadge>
                    : option.label
                }}
                renderValue={(option) => {
                  const segment = segmentsById.get(option.value)
                  return segment
                    ? <ColorBadge color={segment.color}>{segment.name}</ColorBadge>
                    : option.label
                }}
              />
              <FieldError>{fieldState.error?.message}</FieldError>
            </Field>
          )}
        />
        <Field>
          <FieldLabel>{t('page.keywords.columns.priority')}</FieldLabel>
          <Input type="number" min={0} {...form.register('priority')} />
        </Field>
      </div>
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
