import { DRIVE_ATTACHMENT_ROLES, type DriveAttachmentRole, type SitePageDetailDTO } from '@seo/shared'
import { ExternalLink, FilePlus2, Link2, Loader2, Paperclip, Trash } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { toApiError } from '@/api/errors'
import {
  useAttachDriveAttachment,
  useDetachDriveAttachments,
  useDriveAttachments,
  useGenerateDriveTemplates,
} from '@/api/hooks/drive'
import { useGooglePickerSession, useGoogleStatus } from '@/api/hooks/google-integration'
import { PermissionGate } from '@/components'
import {
  Button,
  Field,
  FieldLabel,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui'
import { pickDriveFile } from '@/utils/google-picker'

const PAGE_ROLES: DriveAttachmentRole[] = [
  'text_source',
  'meta_source',
  'tz',
  'audit',
  'other',
]

export function DocumentsTab({
  data,
  connectionId,
}: {
  data: SitePageDetailDTO
  connectionId?: string | null
}) {
  const { t } = useTranslation()
  const [role, setRole] = useState<DriveAttachmentRole>('text_source')
  const [picking, setPicking] = useState(false)

  const google = useGoogleStatus()
  const attachments = useDriveAttachments({
    projectId: data.projectId,
    entityType: 'site-page',
    entityId: data.id,
  })
  const attach = useAttachDriveAttachment()
  const detach = useDetachDriveAttachments()
  const generate = useGenerateDriveTemplates()
  const pickerSession = useGooglePickerSession()

  const hasDriveScope = Boolean(google.data?.hasDrive)
  const hasSheetsWrite = Boolean(google.data?.hasSheetsWrite)
  const busy = attach.isPending || detach.isPending || pickerSession.isPending || picking || generate.isPending
  const items = attachments.data?.items ?? []

  async function onPickAndAttach() {
    setPicking(true)
    try {
      const session = await pickerSession.mutateAsync(connectionId ?? undefined)
      const picked = await pickDriveFile(session, {
        title: t('page.sitePageDetail.documents.pickerTitle'),
      })
      if (!picked) return
      await attach.mutateAsync({
        projectId: data.projectId,
        driveFileId: picked.id,
        role,
        entityType: 'site-page',
        entityId: data.id,
        connectionId: session.connectionId,
        pickerAccessToken: session.accessToken,
      })
      toast.success(t('page.sitePageDetail.documents.attached'))
    }
    catch (err) {
      toast.error(toApiError(err).message || t('toast.error'))
    }
    finally {
      setPicking(false)
    }
  }

  async function onDetach(id: string) {
    try {
      await detach.mutateAsync({ ids: [id] })
      toast.success(t('toast.removed'))
    }
    catch (err) {
      toast.error(toApiError(err).message || t('toast.error'))
    }
  }

  async function onGenerateTemplates() {
    if (!hasSheetsWrite) {
      toast.error(t('page.documents.generateNeedSheetsWrite'))
      return
    }
    try {
      const result = await generate.mutateAsync({
        projectId: data.projectId,
        sitePageIds: [data.id],
      })
      toast.success(
        t('page.documents.generateDone', {
          docs: result.textDocsCreated,
          skipped: result.textDocsSkipped,
          rows: result.metaRowsUpserted,
        }),
      )
    }
    catch (err) {
      toast.error(toApiError(err).message || t('toast.error'))
    }
  }

  return (
    <div className="space-y-4">
      {!hasDriveScope && (
        <p className="text-sm text-muted-foreground">
          {t('page.sitePageDetail.documents.needDriveScope')}
        </p>
      )}

      {hasDriveScope && (
        <PermissionGate permission={['project.edit', 'other.admin']}>
          <>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busy}
                onClick={() => void onGenerateTemplates()}
              >
                {generate.isPending
                  ? <Loader2 className="size-4 animate-spin" />
                  : <FilePlus2 className="size-4" />}
                {t('page.documents.generateTemplates')}
              </Button>
              <p className="w-full text-xs text-muted-foreground">
                {t('page.documents.generateHint')}
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <Field className="sm:w-56">
                <FieldLabel>{t('page.sitePageDetail.documents.role')}</FieldLabel>
                <Select
                  items={PAGE_ROLES.map(r => ({
                    value: r,
                    label: t(`page.documents.roles.${r}`),
                  }))}
                  value={role}
                  onValueChange={(value) => {
                    if (value && (DRIVE_ATTACHMENT_ROLES as readonly string[]).includes(value)) {
                      setRole(value as DriveAttachmentRole)
                    }
                  }}
                  disabled={busy}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent alignItemWithTrigger={false}>
                    {PAGE_ROLES.map(r => (
                      <SelectItem key={r} value={r}>
                        {t(`page.documents.roles.${r}`)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Button type="button" onClick={() => void onPickAndAttach()} disabled={busy}>
                {busy ? <Loader2 className="animate-spin" /> : <Paperclip />}
                {t('page.sitePageDetail.documents.attach')}
              </Button>
            </div>
          </>
        </PermissionGate>
      )}

      {attachments.isLoading && (
        <p className="text-sm text-muted-foreground">{t('form.loading')}</p>
      )}

      {attachments.isError && (
        <p className="text-sm text-destructive">
          {toApiError(attachments.error).message || t('toast.error')}
        </p>
      )}

      {!attachments.isLoading && items.length === 0 && (
        <p className="text-sm text-muted-foreground">
          {t('page.sitePageDetail.documents.empty')}
        </p>
      )}

      {items.length > 0 && (
        <ul className="divide-y rounded-sm border">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm"
            >
              <div className="min-w-0 space-y-0.5">
                <div className="flex items-center gap-2">
                  <Link2 className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  <span className="truncate font-medium">{item.name}</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  {t(`page.documents.roles.${item.role}`)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {item.url && (
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    {t('page.documents.openInDrive')}
                  </a>
                )}
                <PermissionGate permission={['project.edit', 'other.admin']}>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    disabled={busy}
                    onClick={() => void onDetach(item.id)}
                    aria-label={t('toast.removed')}
                  >
                    <Trash />
                  </Button>
                </PermissionGate>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
