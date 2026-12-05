import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

import { usePageGroups } from '@/api/hooks/page-group'
import { SelectMenu } from '@/components'
import {
  Field,
  FieldLabel,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui'
import { useDebounceCallback } from '@/utils/hooks'

const ALL = '__all__'
const NONE = '__none__'

export type SitePageListFilters = {
  search?: string
  groupId?: string
  withoutGroup?: boolean
  neverAudited?: boolean
  archived?: 'active' | 'archived' | 'all'
}

export function DataTableFilters({
  projectId,
  filters,
  setFilters,
}: {
  projectId?: string
  filters: SitePageListFilters
  setFilters: (patch: Partial<SitePageListFilters>) => void
}) {
  const { t } = useTranslation()
  const groups = usePageGroups(
    { projectId, limit: 100 },
    { enabled: Boolean(projectId) },
  )

  const setSearchDebounced = useDebounceCallback((value: string) => {
    setFilters({ search: value || undefined })
  }, 300)

  const groupItems = useMemo(
    () => [
      { label: t('page.sitePages.filter.allGroups'), value: ALL },
      { label: t('page.sitePages.filter.withoutGroup'), value: NONE },
      ...(groups.data?.items ?? []).map(s => ({ label: s.name, value: s.id })),
    ],
    [groups.data?.items, t],
  )

  const auditItems = useMemo(
    () => [
      { label: t('page.sitePages.filter.allAudit'), value: ALL },
      { label: t('page.sitePages.filter.neverAudited'), value: 'true' },
    ],
    [t],
  )

  const archivedItems = useMemo(
    () => [
      { label: t('page.sitePages.filter.activeOnly'), value: 'active' },
      { label: t('page.sitePages.filter.archivedOnly'), value: 'archived' },
      { label: t('page.sitePages.filter.allArchive'), value: 'all' },
    ],
    [t],
  )

  const groupValue = filters.withoutGroup ? NONE : (filters.groupId ?? ALL)

  return (
    <div className="grid max-w-5xl gap-3 md:grid-cols-2 xl:grid-cols-4">
      <Field>
        <FieldLabel>{t('page.sitePages.filter.search')}</FieldLabel>
        <Input
          defaultValue={filters.search ?? ''}
          onChange={e => setSearchDebounced(e.target.value)}
          placeholder={t('page.sitePages.filter.search')}
        />
      </Field>
      <Field>
        <FieldLabel>{t('page.sitePages.filter.group')}</FieldLabel>
        <SelectMenu
          options={groupItems}
          value={groupValue}
          onValueChange={(value) => {
            const next = typeof value === 'string' ? value : ''
            if (!next || next === ALL) {
              setFilters({ groupId: undefined, withoutGroup: undefined })
              return
            }
            if (next === NONE) {
              setFilters({ groupId: undefined, withoutGroup: true })
              return
            }
            setFilters({ groupId: next, withoutGroup: undefined })
          }}
          isSearch
          disabled={!projectId}
          placeholder={t('page.sitePages.filter.group')}
        />
      </Field>
      <Field>
        <FieldLabel>{t('page.sitePages.filter.audit')}</FieldLabel>
        <Select
          items={auditItems}
          value={filters.neverAudited ? 'true' : ALL}
          onValueChange={(value) => {
            setFilters({ neverAudited: value === 'true' ? true : undefined })
          }}
        >
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent alignItemWithTrigger={false}>
            {auditItems.map(item => (
              <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <Field>
        <FieldLabel>{t('page.sitePages.filter.archive')}</FieldLabel>
        <Select
          items={archivedItems}
          value={filters.archived ?? 'active'}
          onValueChange={(value) => {
            setFilters({
              archived: (value as 'active' | 'archived' | 'all') || 'active',
            })
          }}
        >
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent alignItemWithTrigger={false}>
            {archivedItems.map(item => (
              <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
    </div>
  )
}
