import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useMemo } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'

import { toApiError } from '@/api/errors'
import { usePageGroups } from '@/api/hooks/page-group'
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
import { useSitePagesPage } from '../context'

const formSchema = z.object({
  projectId: z.string().uuid({ message: 'Выберите проект' }),
  url: z.string().url({ message: 'Некорректный URL' }),
  groupIds: z.array(z.string().uuid()),
})

type FormValues = z.infer<typeof formSchema>

export function SitePageForm() {
  const { t } = useTranslation()
  const { selected, isSubmitting, submit, closeModal } = useSitePagesPage()
  const { projectId: activeProjectId } = useActiveProject()

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { projectId: '', url: '', groupIds: [] },
  })

  const projectId = useWatch({ control: form.control, name: 'projectId' })
  const groups = usePageGroups(
    { projectId, limit: 100 },
    { enabled: Boolean(projectId) },
  )

  const groupOptions = useMemo(
    () => (groups.data?.items ?? []).map(g => ({ label: g.name, value: g.id })),
    [groups.data?.items],
  )
  const groupsById = useMemo(
    () => new Map((groups.data?.items ?? []).map(g => [g.id, g])),
    [groups.data?.items],
  )

  useEffect(() => {
    form.reset({
      projectId: selected?.projectId ?? activeProjectId ?? '',
      url: selected?.url ?? '',
      groupIds: selected?.groups.map(s => s.id) ?? [],
    })
  }, [selected, activeProjectId, form])

  async function onSubmit(values: FormValues) {
    try {
      await submit(values)
    }
    catch (err) {
      const apiError = toApiError(err)
      for (const [key, message] of Object.entries(apiError.fieldErrors)) {
        form.setError(key as keyof FormValues, { message })
      }
      if (Object.keys(apiError.fieldErrors).length === 0) {
        form.setError('root', { message: apiError.message })
      }
    }
  }

  return (
    <form className="grid gap-4 px-4 pb-4" onSubmit={form.handleSubmit(onSubmit)}>
      <Field data-invalid={Boolean(form.formState.errors.url) || undefined}>
        <FieldLabel>URL</FieldLabel>
        <Input
          {...form.register('url')}
          placeholder="https://example.com/page"
          aria-invalid={Boolean(form.formState.errors.url) || undefined}
        />
        <FieldError>{form.formState.errors.url?.message}</FieldError>
      </Field>
      <Controller
        control={form.control}
        name="groupIds"
        render={({ field, fieldState }) => (
          <Field data-invalid={Boolean(fieldState.error) || undefined}>
            <FieldLabel>{t('page.sitePages.columns.groups')}</FieldLabel>
            <SelectMenu
              options={groupOptions}
              value={field.value}
              onValueChange={(value) => {
                field.onChange(Array.isArray(value) ? value : value ? [value] : [])
              }}
              isSearch
              isMulti
              disabled={!projectId}
              placeholder={t('page.sitePages.form.groupsPlaceholder')}
              emptyMessage={t('page.sitePages.noGroupsYet')}
              renderOption={(option) => {
                const group = groupsById.get(option.value)
                return group
                  ? <ColorBadge color={group.color}>{group.name}</ColorBadge>
                  : option.label
              }}
              renderValue={(option) => {
                const group = groupsById.get(option.value)
                return group
                  ? <ColorBadge color={group.color}>{group.name}</ColorBadge>
                  : option.label
              }}
            />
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
