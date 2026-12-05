import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Field, FieldLabel, Input } from '@/components/ui'
import { useDebounceCallback } from '@/utils/hooks'

export type LanguageListFilters = {
  search?: string
}

export function DataTableFilters({
  filters,
  setFilters,
}: {
  filters: LanguageListFilters
  setFilters: (patch: Partial<LanguageListFilters>) => void
}) {
  const { t } = useTranslation()
  const [search, setSearch] = useState(filters.search ?? '')

  useEffect(() => {
    setSearch(filters.search ?? '')
  }, [filters.search])

  const setSearchDebounced = useDebounceCallback((value: string) => {
    setFilters({ search: value })
  }, 300)

  return (
    <div className="grid max-w-sm gap-3">
      <Field>
        <FieldLabel>{t('page.languages.filter.search')}</FieldLabel>
        <Input
          value={search}
          onChange={(e) => {
            setSearch(e.target.value)
            setSearchDebounced(e.target.value)
          }}
          placeholder={t('page.languages.filter.search')}
        />
      </Field>
    </div>
  )
}
