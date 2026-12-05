import {
  DRIVE_ATTACHMENT_ROLES,
  type DriveAttachmentDTO,
  type DriveAttachmentRole,
} from '@seo/shared'
import { ExternalLink, Link2, Loader2, Paperclip, Trash } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { toApiError } from '@/api/errors'
import {
  useAttachDriveAttachment,
  useDetachDriveAttachments,
  useDriveAttachments,
} from '@/api/hooks/drive'
import { useGooglePickerSession } from '@/api/hooks/google-integration'
import { PermissionGate } from '@/components'
import {
  Button,
  Field,
  FieldLabel,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui'
import { pickDriveFile } from '@/utils/google-picker'

export function AttachmentsPanel({
  projectId,
  connectionId,
  parentFolderId,
  enabled,
}: {
  projectId: string
  connectionId?: string | null
  parentFolderId?: string
  enabled: boolean
}) {
  const { t } = useTranslation()
  const [role, setRole] = useState<DriveAttachmentRole>('other')
  const [picking, setPicking] = useState(false)
  const [filter, setFilter] = useState('')

  const attachments = useDriveAttachments(
    { projectId },
    { enabled },
  )
  const attach = useAttachDriveAttachment()
  const detach = useDetachDriveAttachments()
  const pickerSession = useGooglePickerSession()

  const busy = attach.isPending || detach.isPending || pickerSession.isPending || picking
  const items = attachments.data?.items ?? []
  const filteredItems = useMemo(() => {
    const q = filter.trim().toLowerCase()
    if (!q) return items
    return items.filter((item) => {
      const roleLabel = t(`page.documents.roles.${item.role}`).toLowerCase()
      return item.name.toLowerCase().includes(q) || roleLabel.includes(q)
    })
  }, [filter, items, t])

  async function onPickAndAttach() {
    setPicking(true)
    try {
      const session = await pickerSession.mutateAsync(connectionId ?? undefined)
      const picked = await pickDriveFile(session, {
        title: t('page.documents.attachPickerTitle'),
        parentFolderId,
      })
      if (!picked) return
      await attach.mutateAsync({
        projectId,
        driveFileId: picked.id,
        role,
        entityType: 'project',
        entityId: projectId,
        connectionId: session.connectionId,
        pickerAccessToken: session.accessToken,
      })
      toast.success(t('page.documents.attached'))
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

  if (!enabled) return null

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-sm font-medium">{t('page.documents.attachmentsTitle')}</h2>
          <p className="text-xs text-muted-foreground">{t('page.documents.attachmentsHint')}</p>
        </div>
        <PermissionGate permission={['project.edit', 'other.admin']}>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <Field className="sm:w-48">
              <FieldLabel>{t('page.documents.role')}</FieldLabel>
              <Select
                items={DRIVE_ATTACHMENT_ROLES.map(r => ({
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
                  {DRIVE_ATTACHMENT_ROLES.map(r => (
                    <SelectItem key={r} value={r}>
                      {t(`page.documents.roles.${r}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Button type="button" onClick={() => void onPickAndAttach()} disabled={busy}>
              {busy ? <Loader2 className="animate-spin" /> : <Paperclip />}
              {t('page.documents.attachFile')}
            </Button>
          </div>
        </PermissionGate>
      </div>

      {items.length > 0 && (
        <Input
          value={filter}
          onChange={e => setFilter(e.target.value)}
          placeholder={t('page.documents.filterPlaceholder')}
          className="h-8 max-w-xs"
        />
      )}

      {attachments.isLoading && (
        <p className="text-sm text-muted-foreground">{t('form.loading')}</p>
      )}

      {!attachments.isLoading && items.length === 0 && (
        <p className="text-sm text-muted-foreground">{t('page.documents.attachmentsEmpty')}</p>
      )}

      {!attachments.isLoading && items.length > 0 && filteredItems.length === 0 && (
        <p className="text-sm text-muted-foreground">{t('page.documents.filterEmpty')}</p>
      )}

      {filteredItems.length > 0 && (
        <ul className="divide-y rounded-sm border">
          {filteredItems.map(item => (
            <AttachmentRow
              key={item.id}
              item={item}
              busy={busy}
              onDetach={() => void onDetach(item.id)}
            />
          ))}
        </ul>
      )}
    </section>
  )
}

function AttachmentRow({
  item,
  busy,
  onDetach,
}: {
  item: DriveAttachmentDTO
  busy: boolean
  onDetach: () => void
}) {
  const { t } = useTranslation()
  const entityLabel = item.entityType
    ? t(`page.documents.entityTypes.${item.entityType}`)
    : t('page.documents.entityTypes.project')

  return (
    <li className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
      <div className="min-w-0 space-y-0.5">
        <div className="flex items-center gap-2">
          <Link2 className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          <span className="truncate font-medium">{item.name}</span>
        </div>
        <p className="text-xs text-muted-foreground">
          {t(`page.documents.roles.${item.role}`)}
          {' · '}
          {entityLabel}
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
            onClick={onDetach}
            aria-label={t('toast.removed')}
          >
            <Trash />
          </Button>
        </PermissionGate>
      </div>
    </li>
  )
}

export function AttachListedFileButton({
  projectId,
  connectionId,
  driveFileId,
  disabled,
}: {
  projectId: string
  connectionId?: string | null
  driveFileId: string
  disabled?: boolean
}) {
  const { t } = useTranslation()
  const [role, setRole] = useState<DriveAttachmentRole>('other')
  const [open, setOpen] = useState(false)
  const attach = useAttachDriveAttachment()
  const busy = attach.isPending

  async function onAttach() {
    try {
      // Listed files under the project tree — no picker token needed when already accessible.
      await attach.mutateAsync({
        projectId,
        driveFileId,
        role,
        entityType: 'project',
        entityId: projectId,
        connectionId: connectionId ?? undefined,
      })
      toast.success(t('page.documents.attached'))
      setOpen(false)
    }
    catch (err) {
      toast.error(toApiError(err).message || t('toast.error'))
    }
  }

  if (!open) {
    return (
      <PermissionGate permission={['project.edit', 'other.admin']}>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled || busy}
          onClick={() => setOpen(true)}
        >
          <Paperclip />
          {t('page.documents.attach')}
        </Button>
      </PermissionGate>
    )
  }

  return (
    <PermissionGate permission={['project.edit', 'other.admin']}>
      <div className="flex flex-wrap items-center gap-2">
        <Select
          items={DRIVE_ATTACHMENT_ROLES.map(r => ({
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
          <SelectTrigger className="h-8 w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent alignItemWithTrigger={false}>
            {DRIVE_ATTACHMENT_ROLES.map(r => (
              <SelectItem key={r} value={r}>
                {t(`page.documents.roles.${r}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button type="button" size="sm" disabled={busy} onClick={() => void onAttach()}>
          {busy ? <Loader2 className="animate-spin" /> : <Paperclip />}
          {t('page.documents.attach')}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={busy}
          onClick={() => setOpen(false)}
        >
          {t('form.cancel')}
        </Button>
      </div>
    </PermissionGate>
  )
}
