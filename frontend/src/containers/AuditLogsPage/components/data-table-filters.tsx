import { useEffect, useMemo, useState } from 'react'
import type { AuditAction, AuditResourceType } from '@seo/shared'
import { useTranslation } from 'react-i18next'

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

export type AuditLogListFilters = {
  search?: string
  resourceType?: AuditResourceType | ''
  action?: AuditAction | ''
}

export function DataTableFilters({
  filters,
  setFilters,
}: {
  filters: AuditLogListFilters
  setFilters: (patch: Partial<AuditLogListFilters>) => void
}) {
  const { t } = useTranslation()
  const [search, setSearch] = useState(filters.search ?? '')

  useEffect(() => {
    setSearch(filters.search ?? '')
  }, [filters.search])

  const setSearchDebounced = useDebounceCallback((value: string) => {
    setFilters({ search: value })
  }, 300)

  const resourceItems = useMemo(() => [
    { label: t('page.auditLogs.filter.allTypes'), value: ALL },
    { label: t('page.auditLogs.resource.project'), value: 'project' },
    { label: t('page.auditLogs.resource.link-category'), value: 'link-category' },
    { label: t('page.auditLogs.resource.link'), value: 'link' },
    { label: t('page.auditLogs.resource.user'), value: 'user' },
    { label: t('page.auditLogs.resource.user-role'), value: 'user-role' },
    { label: t('page.auditLogs.resource.language'), value: 'language' },
    { label: t('page.auditLogs.resource.site-page'), value: 'site-page' },
    { label: t('page.auditLogs.resource.page-group'), value: 'page-group' },
    { label: t('page.auditLogs.resource.keyword-segment'), value: 'keyword-segment' },
  ], [t])

  const actionItems = useMemo(() => [
    { label: t('page.auditLogs.filter.allActions'), value: ALL },
    { label: t('page.auditLogs.action.create'), value: 'create' },
    { label: t('page.auditLogs.action.edit'), value: 'edit' },
    { label: t('page.auditLogs.action.remove'), value: 'remove' },
  ], [t])

  return (
    <div className="grid max-w-3xl grid-cols-1 gap-3 sm:grid-cols-3">
      <Field>
        <FieldLabel>{t('page.auditLogs.filter.search')}</FieldLabel>
        <Input
          value={search}
          onChange={(e) => {
            setSearch(e.target.value)
            setSearchDebounced(e.target.value)
          }}
          placeholder={t('page.auditLogs.filter.search')}
        />
      </Field>
      <Field>
        <FieldLabel>{t('page.auditLogs.filter.resourceType')}</FieldLabel>
        <Select
          items={resourceItems}
          value={filters.resourceType || ALL}
          onValueChange={(value) => {
            setFilters({
              resourceType: !value || value === ALL ? '' : value as AuditResourceType,
            })
          }}
          modal={false}
        >
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent alignItemWithTrigger={false}>
            {resourceItems.map(item => (
              <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <Field>
        <FieldLabel>{t('page.auditLogs.filter.action')}</FieldLabel>
        <Select
          items={actionItems}
          value={filters.action || ALL}
          onValueChange={(value) => {
            setFilters({
              action: !value || value === ALL ? '' : value as AuditAction,
            })
          }}
          modal={false}
        >
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent alignItemWithTrigger={false}>
            {actionItems.map(item => (
              <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
    </div>
  )
}
