import type { TextCheckReport } from '@seo/shared'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { Badge } from '@/components/ui'
import { cn } from '@/utils/lib/utils'

function Block({
  title,
  hint,
  children,
}: {
  title: string
  hint?: string
  children: ReactNode
}) {
  return (
    <section className="space-y-2 border-b border-border/80 px-3 py-3 last:border-b-0">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {title}
        </h3>
        {hint ? (
          <span className="text-xs tabular-nums text-muted-foreground">{hint}</span>
        ) : null}
      </div>
      {children}
    </section>
  )
}

function StatGrid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-2 gap-2">{children}</div>
}

function Stat({
  label,
  value,
  hint,
  warn,
}: {
  label: string
  value: string | number
  hint?: string
  warn?: boolean
}) {
  return (
    <div className="rounded-sm bg-muted/30 px-2.5 py-2">
      <div className="text-[11px] text-muted-foreground">{label}</div>
      <div
        className={cn(
          'text-base font-semibold tabular-nums',
          warn && 'text-amber-700 dark:text-amber-300',
        )}
      >
        {value}
      </div>
      {hint ? <div className="text-[11px] text-muted-foreground">{hint}</div> : null}
    </div>
  )
}

function Lines({ children }: { children: ReactNode }) {
  return (
    <div className="-mx-3 border-t border-border/70">
      <div className="divide-y divide-border/60">{children}</div>
    </div>
  )
}

function Line({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex items-center gap-2 px-3 py-1.5 text-sm', className)}>
      {children}
    </div>
  )
}

export function ReportPanel({ report }: { report: TextCheckReport | null }) {
  const { t } = useTranslation()

  if (!report) {
    return (
      <div className="rounded-sm border border-dashed px-3 py-6 text-center text-sm text-muted-foreground">
        {t('page.textStudio.reportEmpty')}
      </div>
    )
  }

  const volOk = report.volume.status === 'ok' || report.volume.status === 'unset'
  const lsiOk = report.lsi.foundCount === report.lsi.total || report.lsi.total === 0
  const aiHigh = report.aiRisk.score >= 50
  const classicOk = report.nausea.classic <= 7
  const academicOk = report.nausea.academic <= 15

  const volumeRange =
    report.volume.min != null && report.volume.max != null
      ? `${report.volume.min}–${report.volume.max}`
      : null
  const volumeDelta =
    report.volume.delta != null
      ? `${report.volume.delta > 0 ? '+' : ''}${report.volume.delta}`
      : null

  return (
    <div className="overflow-hidden rounded-sm border border-border/80 text-sm">
      <Block
        title={t('page.textStudio.report.volume')}
        hint={t(`page.textStudio.volumeStatus.${report.volume.status}`)}
      >
        <div className="flex items-end justify-between gap-3">
          <div
            className={cn(
              'text-2xl font-semibold tabular-nums',
              !volOk && 'text-amber-700 dark:text-amber-300',
            )}
          >
            {report.volume.zbp}
          </div>
          <div className="text-right text-xs text-muted-foreground">
            {volumeRange ? <div>{volumeRange}</div> : null}
            {volumeDelta ? <div>{volumeDelta}</div> : null}
          </div>
        </div>
      </Block>

      <Block
        title={t('page.textStudio.report.keywords')}
        hint={`${report.keywords.foundCount}/${report.keywords.total}`}
      >
        {report.keywords.items.length === 0 ? (
          <p className="text-xs text-muted-foreground">{t('page.textStudio.volumeStatus.unset')}</p>
        ) : (
          <Lines>
            {report.keywords.items.map(item => (
              <Line key={item.phrase}>
                <span
                  className={cn(
                    'min-w-0 flex-1 truncate',
                    !item.found && 'text-amber-700 dark:text-amber-300',
                  )}
                >
                  {item.phrase}
                </span>
                <span className="tabular-nums text-muted-foreground">
                  {item.exactCount}/{item.softCount}
                </span>
              </Line>
            ))}
          </Lines>
        )}
      </Block>

      <Block
        title={t('page.textStudio.report.lsi')}
        hint={`${report.lsi.foundCount}/${report.lsi.total}`}
      >
        {report.lsi.items.length === 0 ? (
          <p className="text-xs text-muted-foreground">{t('page.textStudio.volumeStatus.unset')}</p>
        ) : (
          <Lines>
            {report.lsi.items.map(item => (
              <Line key={item.phrase}>
                <span
                  className={cn(
                    'min-w-0 flex-1 truncate',
                    !item.found && 'text-muted-foreground',
                  )}
                >
                  {item.phrase}
                </span>
                <span className="text-xs text-muted-foreground">
                  {item.found ? '✓' : '○'}
                </span>
              </Line>
            ))}
          </Lines>
        )}
        {!lsiOk ? (
          <p className="text-[11px] text-amber-700 dark:text-amber-300">
            {t('page.textStudio.structure.missing')}
            {': '}
            {report.lsi.total - report.lsi.foundCount}
          </p>
        ) : null}
      </Block>

      <Block title={t('page.textStudio.report.nausea')}>
        <StatGrid>
          <Stat
            label={t('page.textStudio.nausea.classic')}
            value={report.nausea.classic}
            warn={!classicOk}
          />
          <Stat
            label={t('page.textStudio.nausea.academic')}
            value={`${report.nausea.academic}%`}
            warn={!academicOk}
          />
          <Stat
            label={t('page.textStudio.nausea.water')}
            value={`${report.nausea.waterPct}%`}
          />
          <Stat
            label={t('page.textStudio.nausea.words')}
            value={report.nausea.wordCount}
          />
        </StatGrid>
        {report.nausea.topWords.length > 0 ? (
          <Lines>
            {report.nausea.topWords.slice(0, 10).map(w => (
              <Line key={w.word} className="font-mono text-xs">
                <span className="min-w-0 flex-1 truncate">{w.word}</span>
                <span className="tabular-nums text-muted-foreground">
                  {w.count} · {w.densityPct}%
                </span>
              </Line>
            ))}
          </Lines>
        ) : null}
      </Block>

      <Block
        title={t('page.textStudio.report.structure')}
        hint={`H1×${report.structure.h1Count}`}
      >
        {report.structure.missing.length === 0 && report.structure.extra.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            {report.structure.ok ? 'OK' : '—'}
          </p>
        ) : (
          <Lines>
            {report.structure.missing.map(h => (
              <Line
                key={`m-${h.level}-${h.text}`}
                className="text-amber-700 dark:text-amber-300"
              >
                <span className="shrink-0 text-[11px] text-muted-foreground">
                  {t('page.textStudio.structure.missing')}
                </span>
                <span className="min-w-0 flex-1 truncate">
                  H{h.level}: {h.text}
                </span>
              </Line>
            ))}
            {report.structure.extra.map(h => (
              <Line key={`e-${h.level}-${h.text}`}>
                <span className="shrink-0 text-[11px] text-muted-foreground">
                  {t('page.textStudio.structure.extra')}
                </span>
                <span className="min-w-0 flex-1 truncate">
                  H{h.level}: {h.text}
                </span>
              </Line>
            ))}
          </Lines>
        )}
      </Block>

      <Block title={t('page.textStudio.report.anchors')}>
        {report.anchors.items.length === 0 ? (
          <p className="text-xs text-muted-foreground">{t('page.textStudio.volumeStatus.unset')}</p>
        ) : (
          <Lines>
            {report.anchors.items.map((item, idx) => (
              <div key={`${item.anchor}-${idx}`} className="space-y-0.5 px-3 py-1.5">
                <div className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 truncate">{item.anchor}</span>
                  <Badge
                    variant="outline"
                    className={cn(
                      'h-5 text-[10px] font-normal',
                      item.status !== 'matched'
                        && 'border-destructive/25 bg-destructive/10 text-destructive',
                    )}
                  >
                    {t(`page.textStudio.anchorStatus.${item.status}`)}
                  </Badge>
                </div>
                {item.foundUrl ? (
                  <div className="truncate font-mono text-[11px] text-muted-foreground">
                    {item.foundUrl}
                  </div>
                ) : null}
              </div>
            ))}
          </Lines>
        )}
      </Block>

      <Block title={t('page.textStudio.report.locale')}>
        <StatGrid>
          <Stat
            label={t('page.textStudio.locale.target')}
            value={report.locale.target}
            warn={report.locale.match === false}
            hint={
              report.locale.guessed != null
                ? `${t('page.textStudio.locale.guessed')}: ${report.locale.guessed}`
                : undefined
            }
          />
          <Stat
            label={t('page.textStudio.report.aiRisk')}
            value={report.aiRisk.score}
            warn={aiHigh}
          />
        </StatGrid>
        {report.aiRisk.reasons.length > 0 ? (
          <ul className="space-y-1 text-xs text-muted-foreground">
            {report.aiRisk.reasons.map(r => (
              <li key={r}>{t(`page.textStudio.aiReason.${r}`, { defaultValue: r })}</li>
            ))}
          </ul>
        ) : (
          <p className="text-[11px] text-muted-foreground">{t('page.textStudio.aiRiskHint')}</p>
        )}
      </Block>
    </div>
  )
}
