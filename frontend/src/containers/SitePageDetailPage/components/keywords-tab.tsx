import { Plus, Trash } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import type { SitePageDetailDTO } from '@seo/shared'

import { toApiError } from '@/api/errors'
import { useKeywords } from '@/api/hooks/keyword'
import {
  useCreateSitePageKeyword,
  useRemoveSitePageKeywords,
} from '@/api/hooks/site-page'
import { PermissionGate, SelectMenu } from '@/components'
import {
  Button,
  Field,
  FieldLabel,
  Input,
} from '@/components/ui'

export function KeywordsTab({ data }: { data: SitePageDetailDTO }) {
  const { t } = useTranslation()
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [newPhrase, setNewPhrase] = useState('')
  const createKeyword = useCreateSitePageKeyword()
  const removeKeywords = useRemoveSitePageKeywords()

  const catalog = useKeywords(
    { projectId: data.projectId, limit: 200, sort: 'phrase:asc' },
    { enabled: Boolean(data.projectId), placeholderData: false },
  )

  const attachedCatalogIds = useMemo(
    () => new Set(data.keywords.map(k => k.keywordId)),
    [data.keywords],
  )

  const catalogOptions = useMemo(
    () => (catalog.data?.items ?? [])
      .filter(k => !attachedCatalogIds.has(k.id))
      .map(k => ({
        value: k.id,
        label: k.locale ? `${k.phrase} (${k.locale})` : k.phrase,
      })),
    [attachedCatalogIds, catalog.data?.items],
  )

  async function onAttach() {
    if (selectedIds.length === 0) return
    try {
      for (const keywordId of selectedIds) {
        await createKeyword.mutateAsync({
          sitePageId: data.id,
          keywordId,
          sortOrder: 0,
        })
      }
      setSelectedIds([])
      toast.success(t('page.sitePageDetail.attachDone', { count: selectedIds.length }))
    }
    catch (err) {
      toast.error(toApiError(err).message || t('toast.error'))
    }
  }

  async function onCreate() {
    const phrase = newPhrase.trim()
    if (!phrase) return
    try {
      await createKeyword.mutateAsync({
        sitePageId: data.id,
        keyword: phrase,
        sortOrder: 0,
      })
      setNewPhrase('')
      toast.success(t('toast.created'))
    }
    catch (err) {
      toast.error(toApiError(err).message || t('toast.error'))
    }
  }

  async function onRemove(attachId: string) {
    try {
      await removeKeywords.mutateAsync([attachId])
      toast.success(t('toast.removed'))
    }
    catch {
      toast.error(t('toast.error'))
    }
  }

  const busy = createKeyword.isPending || removeKeywords.isPending

  return (
    <div className="space-y-4">
      <PermissionGate permission="site-page.edit">
        <div className="grid max-w-2xl gap-4">
          <Field>
            <FieldLabel>{t('page.sitePageDetail.attachFromCatalog')}</FieldLabel>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
              <div className="min-w-0 flex-1">
                <SelectMenu
                  options={catalogOptions}
                  value={selectedIds}
                  onValueChange={(value) => {
                    setSelectedIds(Array.isArray(value) ? value : value ? [value] : [])
                  }}
                  isSearch
                  isMulti
                  disabled={busy || !data.projectId}
                  placeholder={t('page.sitePageDetail.catalogPlaceholder')}
                  emptyMessage={t('page.sitePageDetail.catalogEmpty')}
                />
              </div>
              <Button
                type="button"
                onClick={() => void onAttach()}
                disabled={busy || selectedIds.length === 0}
              >
                {t('page.sitePageDetail.attach')}
              </Button>
            </div>
          </Field>

          <Field>
            <FieldLabel>{t('page.sitePageDetail.createNew')}</FieldLabel>
            <div className="flex gap-2">
              <Input
                value={newPhrase}
                onChange={e => setNewPhrase(e.target.value)}
                placeholder={t('page.sitePageDetail.keywordPlaceholder')}
                disabled={busy}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    void onCreate()
                  }
                }}
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => void onCreate()}
                disabled={busy || !newPhrase.trim()}
              >
                <Plus />
                {t('page.sitePageDetail.addKeyword')}
              </Button>
            </div>
          </Field>
        </div>
      </PermissionGate>

      <div className="overflow-hidden rounded-sm border">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-left">
            <tr>
              <th className="px-3 py-2 font-medium">{t('page.sitePageDetail.keyword')}</th>
              <th className="px-3 py-2 font-medium">Title</th>
              <th className="px-3 py-2 font-medium">H1</th>
              <th className="px-3 py-2 font-medium">Body</th>
              <th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody>
            {data.keywords.map((item) => {
              const check = data.keywordChecks.find(c => c.keywordId === item.id)
              return (
                <tr key={item.id} className="border-t">
                  <td className="px-3 py-2">
                    <div>{item.phrase}</div>
                    {item.locale && (
                      <div className="text-xs text-muted-foreground">{item.locale}</div>
                    )}
                  </td>
                  <td className="px-3 py-2">{check?.inTitle ? '✓' : '—'}</td>
                  <td className="px-3 py-2">{check?.inH1 ? '✓' : '—'}</td>
                  <td className="px-3 py-2">{check?.inBody ? '✓' : '—'}</td>
                  <td className="px-3 py-2 text-right">
                    <PermissionGate permission="site-page.edit">
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busy}
                        onClick={() => void onRemove(item.id)}
                      >
                        <Trash className="h-4 w-4" />
                      </Button>
                    </PermissionGate>
                  </td>
                </tr>
              )
            })}
            {data.keywords.length === 0 && (
              <tr>
                <td colSpan={5} className="px-3 py-6 text-center text-muted-foreground">
                  {t('table.noResults')}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
