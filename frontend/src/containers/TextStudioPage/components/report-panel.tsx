import type { TextCheckReport } from '@seo/shared'
import { useTranslation } from 'react-i18next'

import { Badge } from '@/components/ui'

function StatusDot({ ok }: { ok: boolean }) {
  return (
    <span
      className={`inline-block size-2 rounded-full ${ok ? 'bg-emerald-500' : 'bg-amber-500'}`}
      aria-hidden
    />
  )
}

export function ReportPanel({ report }: { report: TextCheckReport | null }) {
  const { t } = useTranslation()

  if (!report) {
    return (
      <div className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">
        {t('page.textStudio.reportEmpty')}
      </div>
    )
  }

  const volOk = report.volume.status === 'ok' || report.volume.status === 'unset'
  const keysOk = report.keywords.missing.length === 0
  const aiHigh = report.aiRisk.score >= 50

  return (
    <div className="space-y-4 text-sm">
      <section className="space-y-2 rounded-md border p-3">
        <div className="flex items-center gap-2 font-medium">
          <StatusDot ok={volOk} />
          {t('page.textStudio.report.volume')}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-lg">{report.volume.zbp}</span>
          <Badge variant={volOk ? 'secondary' : 'destructive'}>
            {t(`page.textStudio.volumeStatus.${report.volume.status}`)}
          </Badge>
          {report.volume.min != null && report.volume.max != null && (
            <span className="text-muted-foreground">
              {report.volume.min}–{report.volume.max}
            </span>
          )}
          {report.volume.delta != null && (
            <span className="text-muted-foreground">
              {report.volume.delta > 0 ? '+' : ''}
              {report.volume.delta}
            </span>
          )}
        </div>
      </section>

      <section className="space-y-2 rounded-md border p-3">
        <div className="flex items-center gap-2 font-medium">
          <StatusDot ok={keysOk} />
          {t('page.textStudio.report.keywords')}
          <span className="text-muted-foreground">
            {report.keywords.foundCount}/{report.keywords.total}
          </span>
        </div>
        <ul className="max-h-40 space-y-1 overflow-auto">
          {report.keywords.items.map(item => (
            <li key={item.phrase} className="flex justify-between gap-2">
              <span className={item.found ? '' : 'text-amber-700 dark:text-amber-300'}>
                {item.phrase}
              </span>
              <span className="font-mono text-muted-foreground">
                {item.exactCount}/{item.softCount}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-2 rounded-md border p-3">
        <div className="flex items-center gap-2 font-medium">
          <StatusDot ok={report.lsi.foundCount === report.lsi.total || report.lsi.total === 0} />
          {t('page.textStudio.report.lsi')}
          <span className="text-muted-foreground">
            {report.lsi.foundCount}/{report.lsi.total}
          </span>
        </div>
        <ul className="max-h-28 space-y-1 overflow-auto">
          {report.lsi.items.map(item => (
            <li key={item.phrase} className={item.found ? '' : 'text-muted-foreground'}>
              {item.found ? '✓' : '○'} {item.phrase}
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-2 rounded-md border p-3">
        <div className="font-medium">{t('page.textStudio.report.nausea')}</div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <div className="text-muted-foreground">{t('page.textStudio.nausea.classic')}</div>
            <div className="font-mono text-lg">{report.nausea.classic}</div>
          </div>
          <div>
            <div className="text-muted-foreground">{t('page.textStudio.nausea.academic')}</div>
            <div className="font-mono text-lg">{report.nausea.academic}%</div>
          </div>
          <div>
            <div className="text-muted-foreground">{t('page.textStudio.nausea.water')}</div>
            <div className="font-mono text-lg">{report.nausea.waterPct}%</div>
          </div>
          <div>
            <div className="text-muted-foreground">{t('page.textStudio.nausea.words')}</div>
            <div className="font-mono text-lg">{report.nausea.wordCount}</div>
          </div>
        </div>
        <ul className="max-h-32 space-y-1 overflow-auto border-t pt-2">
          {report.nausea.topWords.slice(0, 10).map(w => (
            <li key={w.word} className="flex justify-between gap-2 font-mono text-xs">
              <span>{w.word}</span>
              <span className="text-muted-foreground">
                {w.count} · {w.densityPct}%
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-2 rounded-md border p-3">
        <div className="flex items-center gap-2 font-medium">
          <StatusDot ok={report.structure.ok} />
          {t('page.textStudio.report.structure')}
          <span className="text-muted-foreground">H1×{report.structure.h1Count}</span>
        </div>
        {report.structure.missing.length > 0 && (
          <div>
            <div className="text-xs text-muted-foreground">{t('page.textStudio.structure.missing')}</div>
            <ul className="space-y-1">
              {report.structure.missing.map(h => (
                <li key={`m-${h.level}-${h.text}`} className="text-amber-700 dark:text-amber-300">
                  H{h.level}: {h.text}
                </li>
              ))}
            </ul>
          </div>
        )}
        {report.structure.extra.length > 0 && (
          <div>
            <div className="text-xs text-muted-foreground">{t('page.textStudio.structure.extra')}</div>
            <ul className="space-y-1">
              {report.structure.extra.map(h => (
                <li key={`e-${h.level}-${h.text}`}>
                  H{h.level}: {h.text}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className="space-y-2 rounded-md border p-3">
        <div className="flex items-center gap-2 font-medium">
          <StatusDot ok={report.anchors.ok} />
          {t('page.textStudio.report.anchors')}
        </div>
        <ul className="max-h-40 space-y-1 overflow-auto">
          {report.anchors.items.map((item, idx) => (
            <li key={`${item.anchor}-${idx}`} className="space-y-0.5">
              <div className="flex items-center gap-2">
                <Badge variant={item.status === 'matched' ? 'secondary' : 'destructive'}>
                  {t(`page.textStudio.anchorStatus.${item.status}`)}
                </Badge>
                <span>{item.anchor}</span>
              </div>
              {item.foundUrl && (
                <div className="truncate font-mono text-xs text-muted-foreground">{item.foundUrl}</div>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-2 rounded-md border p-3">
        <div className="flex items-center gap-2 font-medium">
          <StatusDot ok={report.locale.match !== false} />
          {t('page.textStudio.report.locale')}
        </div>
        <div className="text-muted-foreground">
          {t('page.textStudio.locale.target')}: {report.locale.target}
          {report.locale.guessed != null && (
            <> · {t('page.textStudio.locale.guessed')}: {report.locale.guessed}</>
          )}
        </div>
      </section>

      <section className="space-y-2 rounded-md border p-3">
        <div className="flex items-center gap-2 font-medium">
          <StatusDot ok={!aiHigh} />
          {t('page.textStudio.report.aiRisk')}
          <Badge variant={aiHigh ? 'destructive' : 'secondary'}>{report.aiRisk.score}</Badge>
        </div>
        <p className="text-xs text-muted-foreground">{t('page.textStudio.aiRiskHint')}</p>
        {report.aiRisk.reasons.length > 0 && (
          <ul className="space-y-1 text-xs text-muted-foreground">
            {report.aiRisk.reasons.map(r => (
              <li key={r}>{t(`page.textStudio.aiReason.${r}`, { defaultValue: r })}</li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
