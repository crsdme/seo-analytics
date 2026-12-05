import { useTranslation } from 'react-i18next'

import { Field, FieldLabel, Input } from '@/components/ui'
import { useDebounceCallback } from '@/utils/hooks'

export type UserRoleListFilters = {
  search?: string
}

export function DataTableFilters({
  filters,
  setFilters,
}: {
  filters: UserRoleListFilters
  setFilters: (patch: Partial<UserRoleListFilters>) => void
}) {
  const { t } = useTranslation()

  const setSearchDebounced = useDebounceCallback((value: string) => {
    setFilters({ search: value || undefined })
  }, 300)

  return (
    <div className="grid max-w-xs gap-3">
      <Field>
        <FieldLabel>{t('page.userRoles.filter.search')}</FieldLabel>
        <Input
          defaultValue={filters.search ?? ''}
          onChange={e => setSearchDebounced(e.target.value)}
          placeholder={t('page.userRoles.filter.search')}
        />
      </Field>
    </div>
  )
}
