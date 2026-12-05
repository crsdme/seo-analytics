import { useTranslation } from 'react-i18next'

import {
  Field,
  FieldLabel,
  Input,
} from '@/components/ui'
import { useDebounceCallback } from '@/utils/hooks'

export type CategoryListFilters = {
  search?: string
}

export function DataTableFilters({
  filters,
  setFilters,
}: {
  filters: CategoryListFilters
  setFilters: (patch: Partial<CategoryListFilters>) => void
}) {
  const { t } = useTranslation()

  const setSearchDebounced = useDebounceCallback((value: string) => {
    setFilters({ search: value || undefined })
  }, 300)

  return (
    <div className="grid max-w-sm gap-3">
      <Field>
        <FieldLabel>{t('page.categories.filter.search')}</FieldLabel>
        <Input
          defaultValue={filters.search ?? ''}
          onChange={e => setSearchDebounced(e.target.value)}
          placeholder={t('page.categories.filter.search')}
        />
      </Field>
    </div>
  )
}
