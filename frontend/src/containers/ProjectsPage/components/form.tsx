import { DEFAULT_CONTENT_SELECTOR, SEO_CONTENT_CLASS } from '@seo/shared'
import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { z } from 'zod'

import { toApiError } from '@/api/errors'
import { useBindDrive } from '@/api/hooks/drive'
import {
  useGaProperties,
  useGooglePickerSession,
  useGoogleStatus,
  useGscProperties,
} from '@/api/hooks/google-integration'
import { SelectMenu } from '@/components'
import {
  Button,
  Field,
  FieldError,
  FieldLabel,
  Input,
} from '@/components/ui'
import { pickDriveFolder } from '@/utils/google-picker'
import { useProjectsPage } from '../context'

const projectFormSchema = z.object({
  name: z.string().min(1, { message: 'Укажите название' }).max(200),
  domain: z.string().min(1, { message: 'Укажите домен' }).max(255),
  priority: z.coerce.number().int().min(0).max(9999),
  googleConnectionId: z.string().optional(),
  gscPropertyUri: z.string().optional(),
  gaPropertyId: z.string().optional(),
  driveFolderId: z.string().optional(),
  contentSelector: z.string().optional(),
})

type ProjectFormInput = z.input<typeof projectFormSchema>
type ProjectFormOutput = z.output<typeof projectFormSchema>

function withCurrentOption(
  options: Array<{ value: string; label: string }>,
  current: string | undefined | null,
) {
  if (!current) return options
  if (options.some(o => o.value === current)) return options
  return [{ value: current, label: current }, ...options]
}

export function ProjectForm() {
  const { t } = useTranslation()
  const { selected, isEdit, isSubmitting, submit, closeModal } = useProjectsPage()
  const google = useGoogleStatus()
  const properties = useGscProperties(Boolean(google.data?.connected && isEdit))
  const gaProperties = useGaProperties(Boolean(google.data?.connected && isEdit))
  const bindDrive = useBindDrive()
  const pickerSession = useGooglePickerSession()
  const [boundFolderId, setBoundFolderId] = useState<string | null>(null)
  const [boundFolderName, setBoundFolderName] = useState<string | null>(null)
  const [picking, setPicking] = useState(false)

  const form = useForm<ProjectFormInput, unknown, ProjectFormOutput>({
    resolver: zodResolver(projectFormSchema),
    defaultValues: {
      name: '',
      domain: '',
      priority: 0,
      googleConnectionId: '',
      gscPropertyUri: '',
      gaPropertyId: '',
      driveFolderId: '',
      contentSelector: DEFAULT_CONTENT_SELECTOR,
    },
  })

  const connectionId = useWatch({ control: form.control, name: 'googleConnectionId' })
  const gscPropertyUri = useWatch({ control: form.control, name: 'gscPropertyUri' })
  const gaPropertyId = useWatch({ control: form.control, name: 'gaPropertyId' })

  useEffect(() => {
    form.reset({
      name: selected?.name ?? '',
      domain: selected?.domain ?? '',
      priority: selected?.priority ?? 0,
      googleConnectionId: selected?.googleConnectionId ?? '',
      gscPropertyUri: selected?.gscPropertyUri ?? '',
      gaPropertyId: selected?.gaPropertyId ?? '',
      driveFolderId: selected?.driveFolderId ?? '',
      contentSelector: selected?.contentSelector ?? DEFAULT_CONTENT_SELECTOR,
    })
    setBoundFolderId(selected?.driveFolderId ?? null)
    setBoundFolderName(null)
  }, [selected, form])

  const connections = google.data?.connections ?? []

  const connectionOptions = useMemo(
    () =>
      withCurrentOption(
        connections.map(c => ({
          value: c.id,
          label: c.email ?? c.id,
        })),
        connectionId,
      ),
    [connectionId, connections],
  )

  const gscOptions = useMemo(() => {
    const items = properties.data?.items ?? []
    const filtered = connectionId
      ? items.filter(p => p.connectionId === connectionId)
      : items
    return withCurrentOption(
      filtered.map(p => ({
        value: p.siteUrl,
        label: p.siteUrl,
      })),
      gscPropertyUri,
    )
  }, [connectionId, gscPropertyUri, properties.data?.items])

  const gaOptions = useMemo(() => {
    const items = gaProperties.data?.items ?? []
    const filtered = connectionId
      ? items.filter(p => p.connectionId === connectionId)
      : items
    return withCurrentOption(
      filtered.map(p => ({
        value: p.propertyId,
        label: p.accountDisplayName
          ? `${p.displayName} (${p.accountDisplayName})`
          : p.displayName,
      })),
      gaPropertyId,
    )
  }, [connectionId, gaPropertyId, gaProperties.data?.items])

  async function onSubmit(values: ProjectFormOutput) {
    try {
      await submit({
        name: values.name,
        domain: values.domain,
        priority: values.priority,
        googleConnectionId: values.googleConnectionId ?? '',
        gscPropertyUri: values.gscPropertyUri ?? '',
        gaPropertyId: values.gaPropertyId ?? '',
        driveFolderId: values.driveFolderId ?? '',
        contentSelector: values.contentSelector ?? '',
      })
    }
    catch (err) {
      const apiError = toApiError(err)
      for (const [key, message] of Object.entries(apiError.fieldErrors)) {
        form.setError(key as keyof ProjectFormInput, { message })
      }
      if (Object.keys(apiError.fieldErrors).length === 0) {
        form.setError('root', { message: apiError.message })
      }
    }
  }

  async function onPickExisting() {
    if (!selected) return
    setPicking(true)
    try {
      const conn = form.getValues('googleConnectionId') || selected.googleConnectionId || undefined
      const session = await pickerSession.mutateAsync(conn)
      const picked = await pickDriveFolder(session, t('page.projects.form.drivePickerTitle'))
      if (!picked) return
      const result = await bindDrive.mutateAsync({
        projectId: selected.id,
        folderId: picked.id,
        create: false,
        connectionId: session.connectionId,
        pickerAccessToken: session.accessToken,
      })
      setBoundFolderId(result.folder.id)
      setBoundFolderName(result.folder.name)
      form.setValue('driveFolderId', result.folder.id)
      form.setValue('googleConnectionId', session.connectionId)
      toast.success(t('page.projects.form.driveBound'))
    }
    catch (err) {
      toast.error(toApiError(err).message || t('toast.error'))
    }
    finally {
      setPicking(false)
    }
  }

  async function onCreateDriveRoot() {
    if (!selected) return
    try {
      const conn = form.getValues('googleConnectionId') || selected.googleConnectionId || undefined
      const result = await bindDrive.mutateAsync({
        projectId: selected.id,
        create: true,
        folderName: form.getValues('name') || selected.name,
        connectionId: conn,
      })
      setBoundFolderId(result.folder.id)
      setBoundFolderName(result.folder.name)
      form.setValue('driveFolderId', result.folder.id)
      if (conn) form.setValue('googleConnectionId', conn)
      toast.success(t('page.projects.form.driveCreated'))
    }
    catch (err) {
      toast.error(toApiError(err).message || t('toast.error'))
    }
  }

  const hasDriveScope = Boolean(google.data?.hasDrive)
  const driveBusy = bindDrive.isPending || pickerSession.isPending || picking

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
      <Field data-invalid={Boolean(form.formState.errors.domain) || undefined}>
        <FieldLabel>{t('form.domain')}</FieldLabel>
        <Input
          {...form.register('domain')}
          aria-invalid={Boolean(form.formState.errors.domain) || undefined}
        />
        <FieldError>{form.formState.errors.domain?.message}</FieldError>
      </Field>
      <Field data-invalid={Boolean(form.formState.errors.priority) || undefined}>
        <FieldLabel>{t('page.projects.columns.priority')}</FieldLabel>
        <Input
          type="number"
          min={0}
          max={9999}
          {...form.register('priority')}
          aria-invalid={Boolean(form.formState.errors.priority) || undefined}
        />
        <FieldError>{form.formState.errors.priority?.message}</FieldError>
      </Field>

      {isEdit && (
        <>
          <Controller
            control={form.control}
            name="googleConnectionId"
            render={({ field }) => (
              <Field>
                <FieldLabel>{t('page.projects.form.googleAccount')}</FieldLabel>
                {connections.length > 0 || field.value
                  ? (
                      <SelectMenu
                        options={connectionOptions}
                        value={field.value || null}
                        onValueChange={(value) => {
                          const next = typeof value === 'string' ? value : ''
                          field.onChange(next)
                          form.setValue('gscPropertyUri', '')
                          form.setValue('gaPropertyId', '')
                        }}
                        isSearch
                        clearable
                        placeholder={t('page.projects.form.gscNone')}
                        disabled={google.isLoading}
                      />
                    )
                  : (
                      <p className="text-sm text-muted-foreground">
                        {t('page.projects.form.gscConnectHint')}
                      </p>
                    )}
              </Field>
            )}
          />

          <Controller
            control={form.control}
            name="gscPropertyUri"
            render={({ field }) => (
              <Field>
                <FieldLabel>{t('page.projects.form.gscProperty')}</FieldLabel>
                <SelectMenu
                  options={gscOptions}
                  value={field.value || null}
                  onValueChange={value => field.onChange(typeof value === 'string' ? value : '')}
                  isSearch
                  clearable
                  placeholder={t('page.projects.form.gscNone')}
                  disabled={!connectionId || properties.isLoading}
                />
              </Field>
            )}
          />

          <Controller
            control={form.control}
            name="gaPropertyId"
            render={({ field }) => (
              <Field>
                <FieldLabel>{t('page.projects.form.gaProperty')}</FieldLabel>
                <SelectMenu
                  options={gaOptions}
                  value={field.value || null}
                  onValueChange={value => field.onChange(typeof value === 'string' ? value : '')}
                  isSearch
                  clearable
                  placeholder={t('page.projects.form.gscNone')}
                  disabled={!connectionId || gaProperties.isLoading}
                />
              </Field>
            )}
          />

          <Field data-invalid={Boolean(form.formState.errors.contentSelector) || undefined}>
            <FieldLabel>{t('page.projects.form.contentSelector')}</FieldLabel>
            <Input
              {...form.register('contentSelector')}
              placeholder={DEFAULT_CONTENT_SELECTOR}
              aria-invalid={Boolean(form.formState.errors.contentSelector) || undefined}
            />
            <p className="text-xs text-muted-foreground">
              {t('page.projects.form.contentSelectorHint', { selector: DEFAULT_CONTENT_SELECTOR })}
            </p>
            <p className="font-mono text-[11px] text-muted-foreground">
              {`h1, .${SEO_CONTENT_CLASS}`}
            </p>
            <p className="font-mono text-[11px] text-muted-foreground">
              {`<div class="${SEO_CONTENT_CLASS}">…</div>`}
            </p>
            <FieldError>{form.formState.errors.contentSelector?.message}</FieldError>
          </Field>

          <Field>
            <FieldLabel>{t('page.projects.form.driveFolder')}</FieldLabel>
            {!hasDriveScope
              ? (
                  <p className="text-sm text-muted-foreground">
                    {t('page.projects.form.driveReconnectHint')}
                  </p>
                )
              : (
                  <div className="space-y-2">
                    <p className="text-xs text-muted-foreground">
                      {t('page.projects.form.driveFileHint')}
                    </p>
                    {boundFolderId && (
                      <p className="text-xs text-muted-foreground break-all">
                        {boundFolderName
                          ? t('page.projects.form.driveBoundName', {
                              name: boundFolderName,
                              id: boundFolderId,
                            })
                          : t('page.projects.form.driveBoundId', { id: boundFolderId })}
                      </p>
                    )}
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant={boundFolderId ? 'outline' : 'default'}
                        disabled={driveBusy}
                        onClick={() => void onCreateDriveRoot()}
                      >
                        {bindDrive.isPending && !picking
                          ? <Loader2 className="animate-spin" />
                          : null}
                        {boundFolderId
                          ? t('page.projects.form.driveRecreate')
                          : t('page.projects.form.driveCreate')}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={driveBusy}
                        onClick={() => void onPickExisting()}
                      >
                        {picking || pickerSession.isPending
                          ? <Loader2 className="animate-spin" />
                          : null}
                        {boundFolderId
                          ? t('page.projects.form.driveChange')
                          : t('page.projects.form.drivePick')}
                      </Button>
                    </div>
                    <input type="hidden" {...form.register('driveFolderId')} />
                  </div>
                )}
          </Field>
        </>
      )}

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
