import { useTranslation } from 'react-i18next'

import {
  Field,
  FieldLabel,
  Input,
} from '@/components/ui'
import { useDebounceCallback } from '@/utils/hooks'

export type PageGroupListFilters = {
  search?: string
}

export function DataTableFilters({
  filters,
  setFilters,
}: {
  filters: PageGroupListFilters
  setFilters: (patch: Partial<PageGroupListFilters>) => void
}) {
  const { t } = useTranslation()

  const setSearchDebounced = useDebounceCallback((value: string) => {
    setFilters({ search: value || undefined })
  }, 300)

  return (
    <div className="grid max-w-sm gap-3">
      <Field>
        <FieldLabel>{t('page.pageGroups.filter.search')}</FieldLabel>
        <Input
          defaultValue={filters.search ?? ''}
          onChange={e => setSearchDebounced(e.target.value)}
          placeholder={t('page.pageGroups.filter.search')}
        />
      </Field>
    </div>
  )
}
