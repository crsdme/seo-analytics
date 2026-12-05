import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'

import { toApiError } from '@/api/errors'
import { useLogin } from '@/api/hooks/auth'
import { LanguageButton } from '@/components/LanguageButton'
import {
  Button,
  Field,
  FieldError,
  FieldLabel,
  Input,
} from '@/components/ui'

export function LoginDialog() {
  const { t } = useTranslation()
  const login = useLogin()
  const qc = useQueryClient()
  const [loginValue, setLoginValue] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setFieldErrors({})
    try {
      await login.mutateAsync({ login: loginValue, password })
      await qc.invalidateQueries()
    }
    catch (err) {
      const apiError = toApiError(err)
      setError(apiError.message)
      setFieldErrors(apiError.fieldErrors)
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid bg-background lg:grid-cols-2">
      <div className="relative flex flex-col p-6 md:p-10">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-medium">
            <div className="flex size-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <span className="text-[10px] font-bold tracking-tight">SEO</span>
            </div>
            SEO App
          </div>
          <LanguageButton />
        </div>

        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-sm">
            <div className="mb-6 flex flex-col gap-2 text-center">
              <h1 className="text-2xl font-semibold tracking-tight">
                {t('page.login.title')}
              </h1>
              <p className="text-sm text-muted-foreground">
                {t('page.login.description')}
              </p>
            </div>

            <form className="grid gap-4" onSubmit={onSubmit}>
              <Field data-invalid={Boolean(fieldErrors.login) || undefined}>
                <FieldLabel>{t('form.login')}</FieldLabel>
                <Input
                  value={loginValue}
                  onChange={e => setLoginValue(e.target.value)}
                  autoComplete="username"
                  autoFocus
                  required
                  aria-invalid={Boolean(fieldErrors.login) || undefined}
                />
                <FieldError>{fieldErrors.login}</FieldError>
              </Field>
              <Field data-invalid={Boolean(fieldErrors.password) || undefined}>
                <FieldLabel>{t('form.password')}</FieldLabel>
                <Input
                  type="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                  aria-invalid={Boolean(fieldErrors.password) || undefined}
                />
                <FieldError>{fieldErrors.password}</FieldError>
              </Field>
              {error && Object.keys(fieldErrors).length === 0 && (
                <FieldError>{error}</FieldError>
              )}
              <Button type="submit" className="w-full" disabled={login.isPending}>
                {t('page.login.submit')}
              </Button>
            </form>
          </div>
        </div>
      </div>

      <div className="relative hidden bg-muted lg:block">
        <div className="absolute inset-0 bg-gradient-to-br from-muted via-muted to-muted-foreground/15" />
        <div className="absolute inset-0 opacity-[0.07] [background-image:radial-gradient(circle_at_1px_1px,currentColor_1px,transparent_0)] [background-size:24px_24px]" />
      </div>
    </div>
  )
}
