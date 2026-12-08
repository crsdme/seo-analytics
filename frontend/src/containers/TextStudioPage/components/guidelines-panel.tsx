import type {
  InternalLinkSuggestion,
  TextBriefPayload,
  TextCheckReport,
  TextDocumentSource,
} from '@seo/shared'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { SelectMenu } from '@/components'
import { Badge, Button, Input, Label } from '@/components/ui'

import {
  PAGE_TYPES,
  formatAnchors,
  formatStructure,
  formatVolume,
  listToLines,
  linesToList,
  parseAnchors,
  parseStructure,
  parseVolume,
} from '../brief-helpers'
import { ReportPanel } from './report-panel'

type SideTab = 'score' | 'brief' | 'quality' | 'publish'

function scoreStroke(score: number) {
  if (score >= 80) return 'stroke-emerald-500'
  if (score >= 50) return 'stroke-amber-500'
  return 'stroke-destructive'
}

function scoreTone(score: number) {
  if (score >= 80) return 'text-emerald-700 dark:text-emerald-300'
  if (score >= 50) return 'text-amber-700 dark:text-amber-300'
  return 'text-destructive'
}

function Gauge({ score, label }: { score: number; label: string }) {
  const r = 22
  const c = 2 * Math.PI * r
  const dash = (score / 100) * c
  return (
    <div className="flex flex-col items-center gap-1">
      <div className="relative h-14 w-14">
        <svg viewBox="0 0 54 54" className="h-full w-full -rotate-90">
          <circle cx="27" cy="27" r={r} fill="none" className="stroke-border" strokeWidth="3.5" />
          <circle
            cx="27"
            cy="27"
            r={r}
            fill="none"
            className={scoreStroke(score)}
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeDasharray={`${dash} ${c}`}
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center text-sm font-bold tabular-nums">
          {score}
        </div>
      </div>
      <span className="text-xs text-muted-foreground">{label}</span>
    </div>
  )
}

function MetricTile({
  label,
  value,
  hint,
  valueClassName,
}: {
  label: string
  value: string | number
  hint?: string
  valueClassName?: string
}) {
  return (
    <div className="rounded-sm border px-3 py-2">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className={`text-lg font-semibold tabular-nums ${valueClassName ?? ''}`}>{value}</div>
      {hint ? <div className="text-[11px] text-muted-foreground">{hint}</div> : null}
    </div>
  )
}

type Props = {
  report: TextCheckReport | null
  brief: TextBriefPayload
  onBriefChange: (brief: TextBriefPayload) => void
  metaTitle: string
  metaDescription: string
  slug: string
  onMetaChange: (p: { metaTitle?: string; metaDescription?: string; slug?: string }) => void
  sources: TextDocumentSource[]
  onAddSourceText: (text: string) => void
  suggestions: InternalLinkSuggestion[]
  onSuggestLinks: () => void
  onSyncPages: () => void
  suggestBusy?: boolean
}

export function GuidelinesPanel({
  report,
  brief,
  onBriefChange,
  metaTitle,
  metaDescription,
  slug,
  onMetaChange,
  sources,
  onAddSourceText,
  suggestions,
  onSuggestLinks,
  onSyncPages,
  suggestBusy,
}: Props) {
  const { t } = useTranslation()
  const [tab, setTab] = useState<SideTab>('score')
  const [keywords, setKeywords] = useState(listToLines(brief.keywords))
  const [lsi, setLsi] = useState(listToLines(brief.lsi))
  const [volume, setVolume] = useState(formatVolume(brief.volume))
  const [structure, setStructure] = useState(formatStructure(brief.structure))
  const [anchors, setAnchors] = useState(formatAnchors(brief.anchors))
  const [paste, setPaste] = useState('')

  useEffect(() => {
    setKeywords(listToLines(brief.keywords))
    setLsi(listToLines(brief.lsi))
    setVolume(formatVolume(brief.volume))
    setStructure(formatStructure(brief.structure))
    setAnchors(formatAnchors(brief.anchors))
  }, [brief])

  const localeOptions = useMemo(
    () => [
      { value: 'ru', label: 'ru' },
      { value: 'uk', label: 'uk' },
      { value: 'en', label: 'en' },
    ],
    [],
  )

  const pageTypeOptions = useMemo(
    () =>
      PAGE_TYPES.map(pt => ({
        value: pt,
        label: t(`page.textStudio.pageType.${pt}`),
      })),
    [t],
  )

  const tabs: { id: SideTab; label: string }[] = [
    { id: 'score', label: t('page.textStudio.sideTab.score') },
    { id: 'brief', label: t('page.textStudio.sideTab.brief') },
    { id: 'quality', label: t('page.textStudio.sideTab.quality') },
    { id: 'publish', label: t('page.textStudio.sideTab.publish') },
  ]

  const structureRows = report
    ? ([
        ['words', report.targets.words],
        ['headings', report.targets.headings],
        ['paragraphs', report.targets.paragraphs],
        ['images', report.targets.images],
      ] as const)
    : []

  return (
    <div className="flex h-full min-h-0 flex-col text-sm">
      <div className="shrink-0 border-b px-2">
        <div className="flex gap-0 overflow-x-auto">
          {tabs.map(item => (
            <button
              key={item.id}
              type="button"
              className={`shrink-0 border-b-2 px-2.5 py-2 text-xs font-medium transition-colors ${
                tab === item.id
                  ? 'border-primary text-foreground'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
              onClick={() => setTab(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-auto">
        {tab === 'score' && (
          <div>
            <div className="flex flex-col items-center border-b px-4 py-5">
              <div className="relative h-[94px] w-[168px]">
                <svg viewBox="0 0 168 94" className="h-full w-full">
                  <path
                    d="M 14 88 A 70 70 0 0 1 154 88"
                    fill="none"
                    className="stroke-border"
                    strokeWidth="9"
                    strokeLinecap="round"
                  />
                  <path
                    d="M 14 88 A 70 70 0 0 1 154 88"
                    fill="none"
                    className={scoreStroke(report?.score ?? 0)}
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray={`${((report?.score ?? 0) / 100) * 220} 220`}
                  />
                </svg>
                <div className="absolute inset-0 flex items-end justify-center pb-1">
                  <span className={`text-3xl font-bold tabular-nums ${report ? scoreTone(report.score) : ''}`}>
                    {report?.score ?? '—'}
                  </span>
                  <span className="ml-0.5 text-sm text-muted-foreground">/100</span>
                </div>
              </div>
              <div className="mt-2 flex gap-3 text-xs text-muted-foreground">
                <span>
                  {t('page.textStudio.wordsCount', { count: report?.targets.words.value ?? 0 })}
                </span>
                <span>•</span>
                <span>
                  {t('page.textStudio.readMinutes', { count: report?.targets.readMinutes ?? 0 })}
                </span>
              </div>
            </div>

            {report ? (
              <div className="flex justify-around border-b px-4 py-3">
                <Gauge
                  score={report.gauges.spelling.score}
                  label={t('page.textStudio.gauge.spelling')}
                />
                <Gauge
                  score={report.gauges.readability.score}
                  label={t('page.textStudio.gauge.readability')}
                />
                <Gauge
                  score={report.gauges.seo.score}
                  label={t('page.textStudio.gauge.seo')}
                />
              </div>
            ) : null}

            {report ? (
              <div className="space-y-2 px-4 py-3">
                <div className="text-sm font-medium">
                  {t('page.textStudio.contentStructure')}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {structureRows.map(([key, row]) => (
                    <MetricTile
                      key={key}
                      label={t(`page.textStudio.target.${key}`)}
                      value={row.value}
                      hint={`${row.min}–${row.max}`}
                      valueClassName={row.ok ? undefined : 'text-amber-700 dark:text-amber-300'}
                    />
                  ))}
                </div>
              </div>
            ) : null}

            <div className="border-t">
              <div className="sticky top-0 z-10 border-b bg-background/95 px-4 py-2.5 backdrop-blur">
                <h2 className="text-sm font-medium tracking-tight">
                  {t('page.textStudio.fullCheck')}
                </h2>
              </div>
              <div className="px-4 py-3">
                <ReportPanel report={report} />
              </div>
            </div>
          </div>
        )}

        {tab === 'brief' && (
          <div className="space-y-2 px-4 py-3">
            <div className="grid grid-cols-2 gap-2">
              <SelectMenu
                options={localeOptions}
                value={brief.locale}
                onValueChange={(value) => {
                  const next = typeof value === 'string' ? value : 'ru'
                  onBriefChange({ ...brief, locale: next })
                }}
                className="z-[200]"
                triggerClassName="h-8 w-full justify-between text-xs"
              />
              <SelectMenu
                options={pageTypeOptions}
                value={brief.pageType}
                onValueChange={(value) => {
                  const next = typeof value === 'string' ? value : brief.pageType
                  onBriefChange({
                    ...brief,
                    pageType: next as TextBriefPayload['pageType'],
                  })
                }}
                className="z-[200]"
                triggerClassName="h-8 w-full justify-between text-xs"
              />
            </div>
            <Input
              className="h-8 text-xs"
              placeholder={t('page.textStudio.topic')}
              value={brief.topic}
              onChange={e => onBriefChange({ ...brief, topic: e.target.value })}
            />
            <div>
              <Label className="text-[10px] text-muted-foreground">
                {t('page.textStudio.keywords')}
              </Label>
              <textarea
                className="mt-0.5 min-h-[56px] w-full rounded border bg-background px-2 py-1 font-mono text-xs"
                value={keywords}
                onChange={(e) => {
                  setKeywords(e.target.value)
                  onBriefChange({ ...brief, keywords: linesToList(e.target.value) })
                }}
              />
            </div>
            <div>
              <Label className="text-[10px] text-muted-foreground">{t('page.textStudio.lsi')}</Label>
              <textarea
                className="mt-0.5 min-h-[48px] w-full rounded border bg-background px-2 py-1 font-mono text-xs"
                value={lsi}
                onChange={(e) => {
                  setLsi(e.target.value)
                  onBriefChange({ ...brief, lsi: linesToList(e.target.value) })
                }}
              />
            </div>
            <Input
              className="h-8 text-xs"
              placeholder={t('page.textStudio.volumePlaceholder')}
              value={volume}
              onChange={(e) => {
                setVolume(e.target.value)
                onBriefChange({ ...brief, volume: parseVolume(e.target.value) })
              }}
            />
            <div>
              <Label className="text-[10px] text-muted-foreground">
                {t('page.textStudio.structure')}
              </Label>
              <textarea
                className="mt-0.5 min-h-[56px] w-full rounded border bg-background px-2 py-1 font-mono text-xs"
                value={structure}
                onChange={(e) => {
                  setStructure(e.target.value)
                  onBriefChange({ ...brief, structure: parseStructure(e.target.value) })
                }}
              />
            </div>
            <div>
              <Label className="text-[10px] text-muted-foreground">
                {t('page.textStudio.anchors')}
              </Label>
              <textarea
                className="mt-0.5 min-h-[56px] w-full rounded border bg-background px-2 py-1 font-mono text-xs"
                value={anchors}
                onChange={(e) => {
                  setAnchors(e.target.value)
                  onBriefChange({ ...brief, anchors: parseAnchors(e.target.value) })
                }}
              />
            </div>
          </div>
        )}

        {tab === 'quality' && (
          <div>
            <div className="space-y-2 border-b px-4 py-3">
              <div className="text-xs font-semibold">{t('page.textStudio.languageCheck')}</div>
              {report?.language.issues.length ? (
                <ul className="space-y-1 text-xs text-muted-foreground">
                  {report.language.issues.map((i, idx) => (
                    <li key={`${i.type}-${idx}`}>
                      {t(`page.textStudio.langIssue.${i.type}`)}
                      {i.excerpt ? `: ${i.excerpt}` : ''}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-muted-foreground">
                  {t('page.textStudio.languageNoIssues')}
                </p>
              )}
            </div>

            <div className="space-y-2 px-4 py-3">
              <div className="text-xs font-semibold">{t('page.textStudio.originality')}</div>
              <p className="text-xs text-muted-foreground">
                {t('page.textStudio.originalityStats', {
                  pct: report?.originality.overlapPct ?? 0,
                  count: report?.originality.comparedSources ?? sources.length,
                })}
              </p>
              <div className="flex gap-1">
                <Input
                  className="h-8 text-xs"
                  placeholder={t('page.textStudio.sourcePlaceholder')}
                  value={paste}
                  onChange={e => setPaste(e.target.value)}
                />
                <Button
                  size="sm"
                  type="button"
                  variant="outline"
                  disabled={!paste.trim()}
                  onClick={() => {
                    onAddSourceText(paste.trim())
                    setPaste('')
                  }}
                >
                  +
                </Button>
              </div>
              <ul className="max-h-40 space-y-1 overflow-auto text-xs text-muted-foreground">
                {sources.map(s => (
                  <li key={s.id} className="truncate rounded border px-2 py-1">
                    {s.kind}: {s.label || s.url || `${s.text.slice(0, 40)}…`}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {tab === 'publish' && (
          <div>
            <div className="space-y-2 border-b px-4 py-3">
              <div className="text-xs font-semibold">{t('page.textStudio.metaPublish')}</div>
              <Input
                className="h-8 text-xs"
                placeholder={t('page.textStudio.metaTitle')}
                value={metaTitle}
                onChange={e => onMetaChange({ metaTitle: e.target.value })}
              />
              <p className="text-[10px] text-muted-foreground">{metaTitle.length}/60</p>
              <textarea
                className="min-h-[64px] w-full rounded border bg-background px-2 py-1.5 text-xs"
                placeholder={t('page.textStudio.metaDescription')}
                value={metaDescription}
                onChange={e => onMetaChange({ metaDescription: e.target.value })}
              />
              <p className="text-[10px] text-muted-foreground">{metaDescription.length}/160</p>
              <Input
                className="h-8 text-xs"
                placeholder={t('page.textStudio.slug')}
                value={slug}
                onChange={e => onMetaChange({ slug: e.target.value })}
              />
              <div className="rounded border p-2">
                <p className="truncate text-xs font-medium text-blue-700 dark:text-blue-400">
                  {metaTitle || t('page.textStudio.untitled')}
                </p>
                <p className="truncate text-xs text-emerald-700 dark:text-emerald-400">
                  example.com/{slug || '…'}
                </p>
                <p className="line-clamp-2 text-xs text-muted-foreground">
                  {metaDescription || t('page.textStudio.metaEmpty')}
                </p>
              </div>
              {report && (
                <div className="space-y-1">
                  <p className="text-[10px] uppercase text-muted-foreground">
                    {t('page.textStudio.publishReadiness', {
                      passed: report.publish.passed,
                      total: report.publish.total,
                    })}
                  </p>
                  {report.publish.items.map(item => (
                    <p key={item.id} className="flex items-center gap-1.5 text-xs">
                      <Badge
                        variant={item.ok ? 'secondary' : 'destructive'}
                        className="h-5 px-1.5 text-[10px]"
                      >
                        {item.ok ? 'OK' : 'NO'}
                      </Badge>
                      <span className="text-muted-foreground">
                        {t(`page.textStudio.publish.${item.id}`, { defaultValue: item.id })}
                      </span>
                      <span className="ml-auto text-muted-foreground">{item.detail}</span>
                    </p>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2 px-4 py-3">
              <div className="flex items-center justify-between">
                <div className="text-xs font-semibold">{t('page.textStudio.internalLinks')}</div>
                <div className="flex gap-1">
                  <Button size="xs" variant="ghost" type="button" onClick={onSyncPages}>
                    {t('page.textStudio.sync')}
                  </Button>
                  <Button
                    size="xs"
                    variant="outline"
                    type="button"
                    onClick={onSuggestLinks}
                    disabled={suggestBusy}
                  >
                    {t('page.textStudio.suggest')}
                  </Button>
                </div>
              </div>
              <ul className="max-h-40 space-y-1 overflow-auto text-xs">
                {suggestions.map(s => (
                  <li key={s.sitePageId} className="truncate rounded border px-2 py-1">
                    <a
                      href={s.url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-primary hover:underline"
                    >
                      {s.path}
                    </a>
                    <span className="text-muted-foreground"> — {s.reason}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
