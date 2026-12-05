import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { useSitePages } from '@/api/hooks/site-page'
import {
  Button,
  Checkbox,
  Field,
  FieldLabel,
  Input,
  Skeleton,
} from '@/components/ui'
import { useDebounceCallback } from '@/utils/hooks'
import { useKeywordsPage } from '../context'

export function AttachSheet() {
  const { t } = useTranslation()
  const { selected, isSubmitting, attachPages, closeAttach } = useKeywordsPage()
  const [search, setSearch] = useState('')
  const [selectedIds, setSelectedIds] = useState<string[]>([])

  const setSearchDebounced = useDebounceCallback((value: string) => {
    setSearch(value)
  }, 300)

  const pages = useSitePages(
    {
      projectId: selected?.projectId,
      search: search || undefined,
      page: 1,
      limit: 50,
      archived: 'active',
    },
    { enabled: Boolean(selected?.projectId) },
  )

  const items = pages.data?.items ?? []

  const allSelected = useMemo(
    () => items.length > 0 && items.every(p => selectedIds.includes(p.id)),
    [items, selectedIds],
  )

  function toggle(id: string, checked: boolean) {
    setSelectedIds(prev => (
      checked
        ? (prev.includes(id) ? prev : [...prev, id])
        : prev.filter(x => x !== id)
    ))
  }

  function toggleAll(checked: boolean) {
    if (!checked) {
      setSelectedIds(prev => prev.filter(id => !items.some(p => p.id === id)))
      return
    }
    setSelectedIds(prev => [...new Set([...prev, ...items.map(p => p.id)])])
  }

  return (
    <div className="grid gap-4 px-4 pb-4">
      <div className="rounded-sm border bg-muted/30 px-3 py-2 text-sm">
        <div className="font-medium">{selected?.phrase}</div>
        <div className="text-muted-foreground">
          {t('page.keywords.columns.pages')}: {selected?.pageCount ?? 0}
        </div>
      </div>

      <Field>
        <FieldLabel>{t('page.keywords.filter.searchPages')}</FieldLabel>
        <Input
          defaultValue=""
          onChange={e => setSearchDebounced(e.target.value)}
          placeholder={t('page.keywords.filter.searchPages')}
        />
      </Field>

      <div className="max-h-[50vh] space-y-2 overflow-y-auto rounded-sm border p-2">
        {pages.isLoading
          ? Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-8 w-full" />
            ))
          : items.length === 0
            ? (
                <div className="px-2 py-6 text-center text-sm text-muted-foreground">
                  {t('table.noResults')}
                </div>
              )
            : (
                <>
                  <label className="flex items-center gap-2 border-b px-2 py-2 text-sm">
                    <Checkbox
                      checked={allSelected}
                      onCheckedChange={value => toggleAll(!!value)}
                    />
                    <span>{t('page.keywords.selectAll')}</span>
                  </label>
                  {items.map(page => (
                    <label key={page.id} className="flex items-start gap-2 px-2 py-1.5 text-sm">
                      <Checkbox
                        checked={selectedIds.includes(page.id)}
                        onCheckedChange={value => toggle(page.id, !!value)}
                        className="mt-0.5"
                      />
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{page.path}</span>
                        <span className="block truncate text-xs text-muted-foreground">{page.url}</span>
                      </span>
                    </label>
                  ))}
                </>
              )}
      </div>

      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" onClick={closeAttach}>
          {t('form.cancel')}
        </Button>
        <Button
          disabled={isSubmitting || selectedIds.length === 0}
          onClick={() => void attachPages(selectedIds)}
        >
          {t('page.keywords.attach')}
        </Button>
      </div>
    </div>
  )
}
