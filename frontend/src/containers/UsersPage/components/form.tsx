import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useMemo } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'

import { toApiError } from '@/api/errors'
import { useUserRoles } from '@/api/hooks/user-role'
import {
  Button,
  Checkbox,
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
import { useUsersPage } from '../context'

function createUserFormSchema(isEdit: boolean) {
  return z.object({
    name: z.string().min(1, { message: 'Укажите имя' }).max(200),
    login: z.string().min(1, { message: 'Укажите логин' }).max(64),
    password: isEdit
      ? z.string().max(128).default('')
      : z.string().min(4, { message: 'Минимум 4 символа' }).max(128),
    roleId: z.string().uuid({ message: 'Выберите роль' }),
    active: z.boolean(),
  })
}

type UserFormInput = {
  name: string
  login: string
  password: string
  roleId: string
  active: boolean
}

type UserFormOutput = UserFormInput

export function UserForm() {
  const { t } = useTranslation()
  const { isEdit, selected, isSubmitting, submit, closeModal } = useUsersPage()
  const roles = useUserRoles({ limit: 100 })

  const roleItems = useMemo(
    () => (roles.data?.items ?? []).map(r => ({ label: r.name, value: r.id })),
    [roles.data?.items],
  )

  const schema = useMemo(() => createUserFormSchema(isEdit), [isEdit])

  const form = useForm<UserFormInput, unknown, UserFormOutput>({
    resolver: zodResolver(schema) as never,
    defaultValues: {
      name: '',
      login: '',
      password: '',
      roleId: '',
      active: true,
    },
  })

  useEffect(() => {
    form.reset({
      name: selected?.name ?? '',
      login: selected?.login ?? '',
      password: '',
      roleId: selected?.roleId ?? roles.data?.items[0]?.id ?? '',
      active: selected?.active ?? true,
    })
  }, [selected, roles.data?.items, form])

  async function onSubmit(values: UserFormOutput) {
    try {
      await submit({
        name: values.name,
        login: values.login,
        password: values.password,
        roleId: values.roleId,
        active: values.active,
      })
    }
    catch (err) {
      const apiError = toApiError(err)
      for (const [key, message] of Object.entries(apiError.fieldErrors)) {
        form.setError(key as keyof UserFormInput, { message })
      }
      if (Object.keys(apiError.fieldErrors).length === 0) {
        form.setError('root', { message: apiError.message })
      }
    }
  }

  return (
    <form className="grid gap-4 px-4 pb-4" onSubmit={form.handleSubmit(onSubmit)}>
      <Field data-invalid={Boolean(form.formState.errors.name) || undefined}>
        <FieldLabel>{t('page.users.columns.name')}</FieldLabel>
        <Input
          {...form.register('name')}
          aria-invalid={Boolean(form.formState.errors.name) || undefined}
        />
        <FieldError>{form.formState.errors.name?.message}</FieldError>
      </Field>
      <Field data-invalid={Boolean(form.formState.errors.login) || undefined}>
        <FieldLabel>{t('form.login')}</FieldLabel>
        <Input
          {...form.register('login')}
          aria-invalid={Boolean(form.formState.errors.login) || undefined}
        />
        <FieldError>{form.formState.errors.login?.message}</FieldError>
      </Field>
      <Field data-invalid={Boolean(form.formState.errors.password) || undefined}>
        <FieldLabel>{t('form.password')}</FieldLabel>
        <Input
          type="password"
          {...form.register('password')}
          aria-invalid={Boolean(form.formState.errors.password) || undefined}
        />
        <FieldError>{form.formState.errors.password?.message}</FieldError>
      </Field>
      <Controller
        control={form.control}
        name="roleId"
        render={({ field, fieldState }) => (
          <Field data-invalid={Boolean(fieldState.error) || undefined}>
            <FieldLabel>{t('form.role')}</FieldLabel>
            <Select
              items={roleItems}
              value={field.value || null}
              onValueChange={value => field.onChange(value ?? '')}
              modal={false}
            >
              <SelectTrigger className="w-full" aria-invalid={Boolean(fieldState.error) || undefined}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false}>
                {roleItems.map(item => (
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
        name="active"
        render={({ field }) => (
          <Field className="flex flex-row items-center gap-2">
            <Checkbox checked={field.value} onCheckedChange={value => field.onChange(!!value)} />
            <FieldLabel>{t('form.active')}</FieldLabel>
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
