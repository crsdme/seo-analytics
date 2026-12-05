import { useMemo } from 'react'
import type { LinkStatus } from '@seo/shared'
import { useTranslation } from 'react-i18next'

import { useLinkCategories } from '@/api/hooks/link-category'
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

export type LinkListFilters = {
  search?: string
  categoryId?: string
  status?: LinkStatus
}

export function DataTableFilters({
  projectId,
  filters,
  setFilters,
}: {
  projectId?: string
  filters: LinkListFilters
  setFilters: (patch: Partial<LinkListFilters>) => void
}) {
  const { t } = useTranslation()
  const categories = useLinkCategories({
    projectId,
    limit: 100,
  })

  const setSearchDebounced = useDebounceCallback((value: string) => {
    setFilters({ search: value || undefined })
  }, 300)

  const categoryItems = useMemo(
    () => [
      { label: t('page.links.filter.all'), value: ALL },
      ...(categories.data?.items ?? []).map(c => ({ label: c.name, value: c.id })),
    ],
    [categories.data?.items, t],
  )

  return (
    <div className="grid gap-3 md:grid-cols-2">
      <Field>
        <FieldLabel>{t('page.links.filter.search')}</FieldLabel>
        <Input
          defaultValue={filters.search ?? ''}
          onChange={e => setSearchDebounced(e.target.value)}
          placeholder={t('page.links.filter.search')}
        />
      </Field>
      <Field>
        <FieldLabel>{t('page.links.filter.category')}</FieldLabel>
        <Select
          items={categoryItems}
          value={filters.categoryId ?? ALL}
          onValueChange={(value) => {
            setFilters({
              categoryId: !value || value === ALL ? undefined : value,
            })
          }}
          disabled={!projectId}
        >
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent alignItemWithTrigger={false}>
            {categoryItems.map(item => (
              <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
    </div>
  )
}
