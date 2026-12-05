import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'

import { toApiError } from '@/api/errors'
import {
  Button,
  ColorBadge,
  Field,
  FieldError,
  FieldLabel,
  Input,
} from '@/components/ui'
import { useActiveProject } from '@/contexts/ActiveProjectContext'
import { CATEGORY_COLOR_PRESETS, normalizeHexColor } from '@/utils/lib/color-contrast'
import { cn } from '@/utils/lib/utils'
import { useCategoriesPage } from '../context'

const categoryFormSchema = z.object({
  projectId: z.string().uuid({ message: 'Выберите проект' }),
  name: z.string().min(1, { message: 'Укажите название' }).max(200),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, { message: 'Некорректный цвет' }),
})

type CategoryFormInput = z.input<typeof categoryFormSchema>
type CategoryFormOutput = z.output<typeof categoryFormSchema>

export function CategoryForm() {
  const { t } = useTranslation()
  const { selected, isSubmitting, submit, closeModal } = useCategoriesPage()
  const { projectId: activeProjectId } = useActiveProject()

  const form = useForm<CategoryFormInput, unknown, CategoryFormOutput>({
    resolver: zodResolver(categoryFormSchema),
    defaultValues: { projectId: '', name: '', color: '#64748b' },
  })

  const color = useWatch({ control: form.control, name: 'color' })
  const name = useWatch({ control: form.control, name: 'name' })

  useEffect(() => {
    form.reset({
      projectId: selected?.projectId ?? activeProjectId ?? '',
      name: selected?.name ?? '',
      color: selected?.color ?? '#64748b',
    })
  }, [selected, activeProjectId, form])

  async function onSubmit(values: CategoryFormOutput) {
    try {
      await submit(values)
    }
    catch (err) {
      const apiError = toApiError(err)
      for (const [key, message] of Object.entries(apiError.fieldErrors)) {
        form.setError(key as keyof CategoryFormInput, { message })
      }
      if (Object.keys(apiError.fieldErrors).length === 0) {
        form.setError('root', { message: apiError.message })
      }
    }
  }

  return (
    <form className="grid gap-4 px-4 pb-4" onSubmit={form.handleSubmit(onSubmit)}>
      <Field data-invalid={Boolean(form.formState.errors.name) || undefined}>
        <FieldLabel>{t('form.name')}</FieldLabel>
        <Input
          {...form.register('name')}
          aria-invalid={Boolean(form.formState.errors.name) || undefined}
        />
        <FieldError>{form.formState.errors.name?.message}</FieldError>
      </Field>
      <Field data-invalid={Boolean(form.formState.errors.color) || undefined}>
        <FieldLabel>{t('page.categories.columns.color')}</FieldLabel>
        <div className="flex flex-wrap gap-2">
          {CATEGORY_COLOR_PRESETS.map(preset => (
            <button
              key={preset}
              type="button"
              aria-label={preset}
              className={cn(
                'size-7 rounded-md border border-border transition-shadow',
                color === preset && 'ring-2 ring-ring ring-offset-1 ring-offset-background',
              )}
              style={{ backgroundColor: preset }}
              onClick={() => form.setValue('color', preset, { shouldValidate: true })}
            />
          ))}
        </div>
        <div className="mt-2 flex items-center gap-3">
          <Input
            type="color"
            className="h-9 w-14 cursor-pointer p-1"
            value={normalizeHexColor(color) ?? '#64748b'}
            onChange={(e) => {
              form.setValue('color', e.target.value, { shouldValidate: true })
            }}
          />
          <Input
            className="font-mono uppercase"
            maxLength={7}
            value={color}
            onChange={(e) => {
              form.setValue('color', e.target.value, { shouldValidate: true })
            }}
            aria-invalid={Boolean(form.formState.errors.color) || undefined}
          />
          <ColorBadge color={color}>
            {name || t('page.categories.columns.color')}
          </ColorBadge>
        </div>
        <FieldError>{form.formState.errors.color?.message}</FieldError>
      </Field>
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
