import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'

import { toApiError } from '@/api/errors'
import {
  Button,
  Checkbox,
  Field,
  FieldError,
  FieldLabel,
  Input,
} from '@/components/ui'
import { useLanguagesPage } from '../context'

const languageFormSchema = z.object({
  name: z.string().min(1, { message: 'Укажите название' }).max(200),
  code: z.string().min(1, { message: 'Укажите код' }).max(16),
  priority: z.coerce.number().int(),
  main: z.boolean(),
  active: z.boolean(),
})

type LanguageFormInput = z.input<typeof languageFormSchema>
type LanguageFormOutput = z.output<typeof languageFormSchema>

export function LanguageForm() {
  const { t } = useTranslation()
  const { selected, isSubmitting, submit, closeModal } = useLanguagesPage()

  const form = useForm<LanguageFormInput, unknown, LanguageFormOutput>({
    resolver: zodResolver(languageFormSchema),
    defaultValues: {
      name: '',
      code: '',
      priority: 0,
      main: false,
      active: true,
    },
  })

  useEffect(() => {
    form.reset({
      name: selected?.name ?? '',
      code: selected?.code ?? '',
      priority: selected?.priority ?? 0,
      main: selected?.main ?? false,
      active: selected?.active ?? true,
    })
  }, [selected, form])

  async function onSubmit(values: LanguageFormOutput) {
    try {
      await submit({
        name: values.name,
        code: values.code.trim().toLowerCase(),
        priority: values.priority,
        main: values.main,
        active: values.active,
      })
    }
    catch (err) {
      const apiError = toApiError(err)
      for (const [key, message] of Object.entries(apiError.fieldErrors)) {
        form.setError(key as keyof LanguageFormInput, { message })
      }
      if (Object.keys(apiError.fieldErrors).length === 0) {
        form.setError('root', { message: apiError.message })
      }
    }
  }

  return (
    <form className="grid gap-4 px-4 pb-4" onSubmit={form.handleSubmit(onSubmit)}>
      <Field data-invalid={Boolean(form.formState.errors.name) || undefined}>
        <FieldLabel>{t('page.languages.columns.name')}</FieldLabel>
        <Input
          {...form.register('name')}
          aria-invalid={Boolean(form.formState.errors.name) || undefined}
        />
        <FieldError>{form.formState.errors.name?.message}</FieldError>
      </Field>

      <Field data-invalid={Boolean(form.formState.errors.code) || undefined}>
        <FieldLabel>{t('page.languages.columns.code')}</FieldLabel>
        <Input
          {...form.register('code')}
          placeholder="ru"
          aria-invalid={Boolean(form.formState.errors.code) || undefined}
        />
        <FieldError>{form.formState.errors.code?.message}</FieldError>
      </Field>

      <Field data-invalid={Boolean(form.formState.errors.priority) || undefined}>
        <FieldLabel>{t('page.languages.columns.priority')}</FieldLabel>
        <Input
          type="number"
          {...form.register('priority')}
          aria-invalid={Boolean(form.formState.errors.priority) || undefined}
        />
        <FieldError>{form.formState.errors.priority?.message}</FieldError>
      </Field>

      <Controller
        control={form.control}
        name="active"
        render={({ field }) => (
          <Field className="flex flex-row items-center gap-2">
            <Checkbox checked={field.value} onCheckedChange={value => field.onChange(!!value)} />
            <FieldLabel>{t('page.languages.columns.active')}</FieldLabel>
          </Field>
        )}
      />

      <Controller
        control={form.control}
        name="main"
        render={({ field }) => (
          <Field className="flex flex-row items-center gap-2">
            <Checkbox checked={field.value} onCheckedChange={value => field.onChange(!!value)} />
            <FieldLabel>{t('page.languages.columns.main')}</FieldLabel>
          </Field>
        )}
      />

      {form.formState.errors.root?.message && (
        <FieldError>{form.formState.errors.root.message}</FieldError>
      )}

      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" onClick={closeModal}>
          {t('form.cancel')}
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {t('form.save')}
        </Button>
      </div>
    </form>
  )
}
