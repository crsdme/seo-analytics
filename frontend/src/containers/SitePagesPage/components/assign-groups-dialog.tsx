import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { toApiError } from '@/api/errors'
import { usePageGroups } from '@/api/hooks/page-group'
import { useAssignSitePageGroups } from '@/api/hooks/site-page'
import { SelectMenu } from '@/components'
import {
  Button,
  ColorBadge,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldLabel,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui'

type Mode = 'add' | 'set' | 'remove'

export function AssignGroupsDialog({
  open,
  onOpenChange,
  pageIds,
  projectId,
  onDone,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  pageIds: string[]
  projectId?: string
  onDone?: () => void
}) {
  const { t } = useTranslation()
  const assign = useAssignSitePageGroups()
  const [mode, setMode] = useState<Mode>('add')
  const [selected, setSelected] = useState<string[]>([])
  const groups = usePageGroups(
    { projectId, limit: 100 },
    { enabled: Boolean(projectId) && open },
  )

  const modeItems = useMemo(
    () => [
      { label: t('page.sitePages.assignMode.add'), value: 'add' },
      { label: t('page.sitePages.assignMode.set'), value: 'set' },
      { label: t('page.sitePages.assignMode.remove'), value: 'remove' },
    ],
    [t],
  )

  const groupOptions = useMemo(
    () => (groups.data?.items ?? []).map(g => ({ label: g.name, value: g.id })),
    [groups.data?.items],
  )
  const groupsById = useMemo(
    () => new Map((groups.data?.items ?? []).map(g => [g.id, g])),
    [groups.data?.items],
  )

  async function onSubmit() {
    if (!projectId || selected.length === 0 || pageIds.length === 0) return
    try {
      const result = await assign.mutateAsync({
        ids: pageIds,
        groupIds: selected,
        mode,
      })
      toast.success(t('page.sitePages.assignDone', { count: result.updated }))
      setSelected([])
      onOpenChange(false)
      onDone?.()
    }
    catch (err) {
      toast.error(toApiError(err).message || t('toast.error'))
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('page.sitePages.assignGroups')}</DialogTitle>
          <DialogDescription>
            {t('page.sitePages.assignDescription', { count: pageIds.length })}
          </DialogDescription>
        </DialogHeader>

        {!projectId
          ? <p className="text-sm text-muted-foreground">{t('page.sitePages.assignNeedProject')}</p>
          : (
              <div className="grid gap-4">
                <Field>
                  <FieldLabel>{t('page.sitePages.assignModeLabel')}</FieldLabel>
                  <Select
                    items={modeItems}
                    value={mode}
                    onValueChange={value => setMode((value as Mode) || 'add')}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent alignItemWithTrigger={false}>
                      {modeItems.map(item => (
                        <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field>
                  <FieldLabel>{t('page.sitePages.columns.groups')}</FieldLabel>
                  <SelectMenu
                    options={groupOptions}
                    value={selected}
                    onValueChange={(value) => {
                      setSelected(Array.isArray(value) ? value : value ? [value] : [])
                    }}
                    isSearch
                    isMulti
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
                </Field>
              </div>
            )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t('form.cancel')}
          </Button>
          <Button
            onClick={() => void onSubmit()}
            disabled={!projectId || selected.length === 0 || assign.isPending}
          >
            {t('form.save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
