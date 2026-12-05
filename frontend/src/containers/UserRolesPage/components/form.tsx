import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { Controller, useForm } from 'react-hook-form'
import {
  ALL_PERMISSIONS,
  authPermissionSchema,
  groupPermissions,
  type AuthPermission,
  type Permission,
} from '@seo/shared'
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
import { useUserRolesPage } from '../context'

const FORM_PERMISSIONS: Permission[] = [...ALL_PERMISSIONS]
const GROUPS = groupPermissions(FORM_PERMISSIONS)

const userRoleFormSchema = z.object({
  name: z.string().min(1, { message: 'Укажите название' }).max(200),
  permissions: z.array(authPermissionSchema).min(1, { message: 'Выберите права' }),
  active: z.boolean(),
})

type UserRoleFormInput = z.input<typeof userRoleFormSchema>
type UserRoleFormOutput = z.output<typeof userRoleFormSchema>

export function UserRoleForm() {
  const { t } = useTranslation()
  const { isEdit, selected, isSubmitting, submit, closeModal } = useUserRolesPage()

  const form = useForm<UserRoleFormInput, unknown, UserRoleFormOutput>({
    resolver: zodResolver(userRoleFormSchema),
    defaultValues: {
      name: '',
      permissions: [],
      active: true,
    },
  })

  useEffect(() => {
    form.reset({
      name: selected?.name ?? '',
      permissions: (selected?.permissions as AuthPermission[] | undefined) ?? [],
      active: selected?.active ?? true,
    })
  }, [selected, form])

  function togglePermission(permission: AuthPermission, checked: boolean) {
    const current = form.getValues('permissions') as AuthPermission[]
    form.setValue(
      'permissions',
      checked
        ? (current.includes(permission) ? current : [...current, permission])
        : current.filter(p => p !== permission),
      { shouldValidate: true },
    )
  }

  function setGroup(permissions: Permission[], checked: boolean) {
    const current = new Set(form.getValues('permissions') as AuthPermission[])
    for (const permission of permissions) {
      if (checked) current.add(permission)
      else current.delete(permission)
    }
    form.setValue('permissions', [...current], { shouldValidate: true })
  }

  async function onSubmit(values: UserRoleFormOutput) {
    try {
      await submit({
        name: values.name,
        permissions: values.permissions,
        active: values.active,
      })
    }
    catch (err) {
      const apiError = toApiError(err)
      for (const [key, message] of Object.entries(apiError.fieldErrors)) {
        form.setError(key as keyof UserRoleFormInput, { message })
      }
      if (Object.keys(apiError.fieldErrors).length === 0) {
        form.setError('root', { message: apiError.message })
      }
    }
  }

  const permissions = form.watch('permissions') as AuthPermission[]
  const hasAdmin = permissions.includes('other.admin')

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

      <Controller
        control={form.control}
        name="active"
        render={({ field }) => (
          <Field orientation="horizontal">
            <Checkbox checked={field.value} onCheckedChange={value => field.onChange(!!value)} />
            <FieldLabel>{t('form.active')}</FieldLabel>
          </Field>
        )}
      />

      <Field
        data-invalid={Boolean(form.formState.errors.permissions) || undefined}
        className="rounded-md border border-amber-500/40 bg-amber-500/5 p-3"
      >
        <label className="flex items-start gap-2 text-sm">
          <Checkbox
            checked={hasAdmin}
            onCheckedChange={value => togglePermission('other.admin', !!value)}
          />
          <span className="grid gap-1">
            <span className="font-medium">{t('permission.other.admin')}</span>
            <span className="text-xs text-muted-foreground">{t('permission.other.adminHint')}</span>
            <span className="font-mono text-[11px] text-muted-foreground">other.admin</span>
          </span>
        </label>
      </Field>

      <Field data-invalid={Boolean(form.formState.errors.permissions) || undefined}>
        <FieldLabel>{t('form.permissions')}</FieldLabel>
        <div className="max-h-96 space-y-4 overflow-y-auto rounded-md border p-3">
          {GROUPS.map(group => {
            const selectedCount = group.permissions.filter(p => permissions.includes(p)).length
            const allSelected = selectedCount === group.permissions.length
            return (
              <div key={group.id} className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium">
                    {t(`permission.group.${group.id}`, { defaultValue: group.id })}
                  </p>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-xs"
                    onClick={() => setGroup(group.permissions, !allSelected)}
                  >
                    {allSelected ? t('form.clearGroup') : t('form.selectGroup')}
                  </Button>
                </div>
                <div className="space-y-2 pl-1">
                  {group.permissions.map(permission => (
                    <label key={permission} className="flex items-start gap-2 text-sm">
                      <Checkbox
                        checked={permissions.includes(permission)}
                        onCheckedChange={value => togglePermission(permission, !!value)}
                      />
                      <span className="grid gap-0.5">
                        <span>{t(`permission.${permission}`, { defaultValue: permission })}</span>
                        <span className="font-mono text-[11px] text-muted-foreground">{permission}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
        <FieldError>{form.formState.errors.permissions?.message}</FieldError>
      </Field>

      {form.formState.errors.root?.message && (
        <FieldError>{form.formState.errors.root.message}</FieldError>
      )}
      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" onClick={closeModal}>{t('form.cancel')}</Button>
        <Button type="submit" disabled={isSubmitting || (!isEdit && permissions.length === 0)}>
          {t('form.save')}
        </Button>
      </div>
    </form>
  )
}
