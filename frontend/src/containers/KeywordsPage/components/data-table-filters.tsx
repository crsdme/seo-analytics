import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

import { useKeywordSegments } from '@/api/hooks/keyword-segment'
import { useLanguages } from '@/api/hooks/language'
import { SelectMenu } from '@/components'
import {
  Field,
  FieldLabel,
  Input,
} from '@/components/ui'
import { useDebounceCallback } from '@/utils/hooks'

const ALL = '__all__'
const NONE = '__none__'

export type KeywordListFilters = {
  search?: string
  segmentId?: string
  withoutSegment?: boolean
  locale?: string
  unattached?: boolean
}

export function DataTableFilters({
  projectId,
  filters,
  setFilters,
}: {
  projectId?: string
  filters: KeywordListFilters
  setFilters: (patch: Partial<KeywordListFilters>) => void
}) {
  const { t } = useTranslation()
  const languages = useLanguages({ limit: 100 })
  const segments = useKeywordSegments(
    { projectId, limit: 100 },
    { enabled: Boolean(projectId) },
  )

  const setSearchDebounced = useDebounceCallback((value: string) => {
    setFilters({ search: value || undefined })
  }, 300)

  const segmentItems = useMemo(
    () => [
      { label: t('page.keywords.filter.allSegments'), value: ALL },
      { label: t('page.keywords.filter.withoutSegment'), value: NONE },
      ...(segments.data?.items ?? []).map(s => ({ label: s.name, value: s.id })),
    ],
    [segments.data?.items, t],
  )

  const localeItems = useMemo(
    () => [
      { label: t('page.keywords.filter.allLocales'), value: ALL },
      ...(languages.data?.items ?? [])
        .filter(lang => lang.active)
        .map(lang => ({ label: `${lang.name} (${lang.code})`, value: lang.code })),
    ],
    [languages.data?.items, t],
  )

  const attachedItems = useMemo(
    () => [
      { label: t('page.keywords.filter.allAttached'), value: ALL },
      { label: t('page.keywords.filter.unattached'), value: 'true' },
    ],
    [t],
  )

  const segmentValue = filters.withoutSegment ? NONE : (filters.segmentId ?? ALL)

  return (
    <div className="grid max-w-5xl gap-3 md:grid-cols-2 xl:grid-cols-4">
      <Field>
        <FieldLabel>{t('page.keywords.filter.search')}</FieldLabel>
        <Input
          defaultValue={filters.search ?? ''}
          onChange={e => setSearchDebounced(e.target.value)}
          placeholder={t('page.keywords.filter.search')}
        />
      </Field>
      <Field>
        <FieldLabel>{t('page.keywords.filter.segment')}</FieldLabel>
        <SelectMenu
          options={segmentItems}
          value={segmentValue}
          onValueChange={(value) => {
            const next = typeof value === 'string' ? value : ''
            if (!next || next === ALL) {
              setFilters({ segmentId: undefined, withoutSegment: undefined })
              return
            }
            if (next === NONE) {
              setFilters({ segmentId: undefined, withoutSegment: true })
              return
            }
            setFilters({ segmentId: next, withoutSegment: undefined })
          }}
          isSearch
          disabled={!projectId}
          placeholder={t('page.keywords.filter.segment')}
        />
      </Field>
      <Field>
        <FieldLabel>{t('page.keywords.filter.locale')}</FieldLabel>
        <SelectMenu
          options={localeItems}
          value={filters.locale ?? ALL}
          onValueChange={(value) => {
            const next = typeof value === 'string' ? value : ''
            setFilters({
              locale: !next || next === ALL ? undefined : next,
            })
          }}
          isSearch
          placeholder={t('page.keywords.filter.locale')}
        />
      </Field>
      <Field>
        <FieldLabel>{t('page.keywords.filter.attached')}</FieldLabel>
        <SelectMenu
          options={attachedItems}
          value={filters.unattached ? 'true' : ALL}
          onValueChange={(value) => {
            const next = typeof value === 'string' ? value : ''
            setFilters({
              unattached: next === 'true' ? true : undefined,
            })
          }}
          placeholder={t('page.keywords.filter.attached')}
        />
      </Field>
    </div>
  )
}
