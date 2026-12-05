import type { LinkDTO } from '@seo/shared'
import { useTranslation } from 'react-i18next'

import { useLinkChecks, useSerpInspections } from '@/api/hooks/link'
import { SerpIndexBadge, StatusBadge } from '@/components/ui'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui'

export function HistorySheet({
  link,
  open,
  onOpenChange,
}: {
  link: LinkDTO | undefined
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { t } = useTranslation()
  const checks = useLinkChecks(link?.id, open)
  const inspections = useSerpInspections(link?.id, open)

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-xl" side="right">
        <SheetHeader>
          <SheetTitle>{t('page.links.history.title')}</SheetTitle>
          <SheetDescription className="truncate">
            {link?.sourceUrl}
          </SheetDescription>
        </SheetHeader>
        <div className="space-y-6 px-4 pb-6">
          <section className="space-y-3">
            <h3 className="text-sm font-medium">{t('page.links.history.htmlTitle')}</h3>
            {checks.isLoading && (
              <p className="text-sm text-muted-foreground">{t('form.loading')}</p>
            )}
            {!checks.isLoading && (checks.data?.items.length ?? 0) === 0 && (
              <p className="text-sm text-muted-foreground">{t('table.noResults')}</p>
            )}
            {checks.data?.items.map(item => (
              <div key={item.id} className="rounded-sm border p-3 text-sm space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <StatusBadge status={item.result} />
                  <span className="text-muted-foreground">
                    {new Date(item.checkedAt).toLocaleString()}
                  </span>
                </div>
                <div className="text-muted-foreground">
                  HTTP
                  {' '}
                  {item.httpStatus ?? '—'}
                  {' · '}
                  {item.durationMs != null ? `${item.durationMs}ms` : '—'}
                </div>
                {item.foundAnchor && (
                  <div>
                    {t('page.links.history.foundAnchor')}
                    :
                    {' '}
                    {item.foundAnchor}
                  </div>
                )}
                {item.foundRel && item.foundRel.length > 0 && (
                  <div>
                    rel:
                    {' '}
                    {item.foundRel.join(' ')}
                  </div>
                )}
                {item.isDofollow != null && (
                  <div>
                    {item.isDofollow ? 'dofollow' : 'nofollow'}
                  </div>
                )}
                {item.isIndexable != null && (
                  <div>
                    {t('page.links.columns.indexable')}
                    :
                    {' '}
                    {item.isIndexable ? 'yes' : 'no'}
                  </div>
                )}
                {item.redirectChain && item.redirectChain.length > 0 && (
                  <div className="text-xs text-muted-foreground">
                    {item.redirectChain.map(h => `${h.status} ${h.url}`).join(' → ')}
                  </div>
                )}
                {item.errorMessage && (
                  <div className="text-destructive">{item.errorMessage}</div>
                )}
              </div>
            ))}
          </section>

          <section className="space-y-3">
            <h3 className="text-sm font-medium">{t('page.links.history.serpTitle')}</h3>
            <p className="text-xs text-muted-foreground">{t('page.links.serpDisclaimer')}</p>
            {inspections.isLoading && (
              <p className="text-sm text-muted-foreground">{t('form.loading')}</p>
            )}
            {!inspections.isLoading && (inspections.data?.items.length ?? 0) === 0 && (
              <p className="text-sm text-muted-foreground">{t('table.noResults')}</p>
            )}
            {inspections.data?.items.map(item => (
              <div key={item.id} className="rounded-sm border p-3 text-sm space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <SerpIndexBadge status={item.verdict} />
                  <span className="text-muted-foreground">
                    {new Date(item.inspectedAt).toLocaleString()}
                  </span>
                </div>
                <div className="text-muted-foreground">
                  HTTP
                  {' '}
                  {item.httpStatus ?? '—'}
                  {' · '}
                  {item.durationMs != null ? `${item.durationMs}ms` : '—'}
                  {item.provider ? ` · ${item.provider}` : ''}
                </div>
                {item.errorMessage && (
                  <div className="text-destructive">{item.errorMessage}</div>
                )}
              </div>
            ))}
          </section>
        </div>
      </SheetContent>
    </Sheet>
  )
}
