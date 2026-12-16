import type {
  TextAnchorPair,
  TextBriefPayload,
  TextCheckLocale,
  TextCheckPayload,
  TextCheckReport,
  TextStructureHeading,
} from '../schemas/text-studio.js'

/** Map admin language codes onto built-in check dictionaries. */
export function resolveCheckLocale(locale: string): TextCheckLocale {
  const code = locale.trim().toLowerCase()
  if (code === 'ru' || code.startsWith('ru-')) return 'ru'
  if (code === 'uk' || code === 'ua' || code.startsWith('uk-') || code.startsWith('ua-')) return 'uk'
  if (code === 'en' || code.startsWith('en-')) return 'en'
  return 'en'
}

const STOPWORDS: Record<TextCheckLocale, ReadonlySet<string>> = {
  ru: new Set([
    'и', 'в', 'во', 'не', 'что', 'он', 'на', 'я', 'с', 'со', 'как', 'а', 'то', 'все', 'она', 'так',
    'его', 'но', 'да', 'ты', 'к', 'у', 'же', 'вы', 'за', 'бы', 'по', 'только', 'ее', 'мне', 'было',
    'вот', 'от', 'меня', 'еще', 'нет', 'о', 'из', 'ему', 'теперь', 'когда', 'даже', 'ну', 'вдруг',
    'ли', 'если', 'уже', 'или', 'ни', 'быть', 'был', 'него', 'до', 'вас', 'нибудь', 'опять', 'уж',
    'вам', 'ведь', 'там', 'потом', 'себя', 'ничего', 'ей', 'может', 'они', 'тут', 'где', 'есть',
    'надо', 'ней', 'для', 'мы', 'тебя', 'их', 'чем', 'была', 'сам', 'чтоб', 'без', 'будто', 'чего',
    'раз', 'тоже', 'себе', 'под', 'будет', 'ж', 'тогда', 'кто', 'этот', 'того', 'потому', 'этого',
    'какой', 'совсем', 'ним', 'здесь', 'этом', 'один', 'почти', 'мой', 'тем', 'чтобы', 'нее', 'сейчас',
    'были', 'куда', 'зачем', 'всех', 'никогда', 'можно', 'при', 'наконец', 'два', 'об', 'другой',
    'хоть', 'после', 'над', 'больше', 'тот', 'через', 'эти', 'нас', 'про', 'всего', 'них', 'какая',
    'много', 'разве', 'три', 'эту', 'моя', 'впрочем', 'хорошо', 'свою', 'этой', 'перед', 'иногда',
    'лучше', 'чуть', 'том', 'нельзя', 'такой', 'им', 'более', 'всегда', 'конечно', 'всю', 'между',
  ]),
  uk: new Set([
    'і', 'й', 'в', 'у', 'на', 'з', 'із', 'зі', 'не', 'що', 'це', 'то', 'як', 'а', 'але', 'чи', 'та',
    'для', 'про', 'від', 'до', 'по', 'за', 'під', 'над', 'при', 'без', 'або', 'же', 'б', 'би', 'ще',
    'вже', 'тільки', 'лише', 'там', 'тут', 'де', 'коли', 'якщо', 'бо', 'тоді', 'після', 'перед',
    'між', 'через', 'також', 'він', 'вона', 'воно', 'вони', 'ми', 'ви', 'я', 'ти', 'його', 'її',
    'їх', 'нас', 'вас', 'мене', 'тебе', 'нього', 'неї', 'них', 'цього', 'той', 'ця', 'ці', 'цей',
    'одна', 'один', 'два', 'три', 'є', 'бути', 'був', 'була', 'було', 'були', 'може', 'можна',
    'треба', 'дуже', 'більше', 'менше', 'всього', 'нічого', 'сам', 'сама', 'саме', 'себе',
  ]),
  en: new Set([
    'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'as', 'by', 'with',
    'from', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had', 'do', 'does',
    'did', 'will', 'would', 'could', 'should', 'may', 'might', 'must', 'shall', 'can', 'need',
    'it', 'its', 'this', 'that', 'these', 'those', 'i', 'you', 'he', 'she', 'we', 'they', 'me',
    'him', 'her', 'us', 'them', 'my', 'your', 'his', 'our', 'their', 'not', 'no', 'yes', 'so',
    'if', 'then', 'than', 'when', 'where', 'which', 'who', 'whom', 'what', 'why', 'how', 'all',
    'each', 'every', 'both', 'few', 'more', 'most', 'other', 'some', 'such', 'only', 'own', 'same',
    'too', 'very', 'just', 'also', 'into', 'over', 'after', 'before', 'about', 'between', 'through',
    'during', 'above', 'below', 'up', 'down', 'out', 'off', 'again', 'further', 'once', 'here',
    'there', 'any', 'nor', 'because', 'while', 'although', 'though',
  ]),
}

const AI_PHRASES: Record<TextCheckLocale, string[]> = {
  ru: [
    'в современном мире', 'важно отметить', 'следует отметить', 'в заключение', 'подводя итог',
    'нельзя не упомянуть', 'таким образом', 'в данной статье', 'разберем подробнее',
    'играет важную роль', 'является ключевым', 'стоит отметить',
  ],
  uk: [
    'у сучасному світі', 'важливо зазначити', 'слід зазначити', 'підсумовуючи', 'таким чином',
    'у цій статті', 'відіграє важливу роль', 'є ключовим', 'варто зазначити',
  ],
  en: [
    'in today\'s world', 'it is important to note', 'in conclusion', 'delve into', 'tapestry',
    'landscape of', 'navigate the', 'unlock the potential', 'comprehensive guide',
    'when it comes to', 'plays a crucial role', 'in this article',
  ],
}

/** Truncate toward zero to 2 decimal places (Istio classic nausea). */
export function trunc2(n: number): number {
  return Math.trunc(n * 100) / 100
}

/** Strip Markdown / URLs; keep heading text and visible link anchors (ТЗ §6). */
export function markdownToPlainForZbp(markdown: string): string {
  let s = markdown.replace(/\r\n/g, '\n')
  // code fences / inline code
  s = s.replace(/```[\s\S]*?```/g, ' ')
  s = s.replace(/`[^`]*`/g, ' ')
  // images ![alt](url) → alt
  s = s.replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
  // links [anchor](url) → anchor
  s = s.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
  // bare URLs
  s = s.replace(/https?:\/\/[^\s<>\])]+/gi, ' ')
  // headings markers
  s = s.replace(/^#{1,6}\s+/gm, '')
  // emphasis / bold
  s = s.replace(/(\*\*|__|\*|_)/g, '')
  // list markers / blockquotes
  s = s.replace(/^\s*[-*+]\s+/gm, '')
  s = s.replace(/^\s*\d+\.\s+/gm, '')
  s = s.replace(/^\s*>\s?/gm, '')
  // html tags
  s = s.replace(/<[^>]+>/g, ' ')
  return s
}

export function countZbp(markdown: string): number {
  const plain = markdownToPlainForZbp(markdown)
  return plain.replace(/\s+/g, '').length
}

export function tokenizeWords(text: string): string[] {
  const normalized = text.toLowerCase().replace(/ё/g, 'е')
  const matches = normalized.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu)
  return matches ?? []
}

function softNormalize(phrase: string): string {
  return phrase
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[’']/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
}

/** Count non-overlapping case-insensitive substring hits. */
function countOccurrences(haystack: string, needle: string): number {
  if (!needle) return 0
  let count = 0
  let from = 0
  while (from <= haystack.length - needle.length) {
    const idx = haystack.indexOf(needle, from)
    if (idx === -1) break
    count += 1
    from = idx + Math.max(needle.length, 1)
  }
  return count
}

/** Soft: collapse spaces; strip common Slavic / English endings on last token for looser match. */
function softVariants(phrase: string): string[] {
  const base = softNormalize(phrase)
  const out = new Set<string>([base])
  const parts = base.split(' ')
  if (parts.length === 0) return [...out]
  const last = parts[parts.length - 1]!
  const stems = [
    last.replace(/(иями|ями|ами|ого|ему|ыми|ими|ой|ей|ом|ем|ах|ях|ам|ям|ов|ев|ий|ый|ая|яя|ое|ее|ые|ие|ть|ти)$/i, ''),
    last.replace(/(ing|ed|es|s)$/i, ''),
    last.replace(/(а|я|у|ю|ы|и|е|о|ь)$/i, ''),
  ]
  for (const stem of stems) {
    if (stem.length >= 3) {
      parts[parts.length - 1] = stem
      out.add(parts.join(' '))
    }
  }
  return [...out]
}

export type MdLink = { anchor: string; url: string; inHeading: boolean }
export type MdHeading = { level: number; text: string }

export function parseMarkdownStructure(markdown: string): { headings: MdHeading[]; links: MdLink[] } {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n')
  const headings: MdHeading[] = []
  const links: MdLink[] = []
  const linkRe = /\[([^\]]+)\]\((https?:[^)\s]+)\)/g

  for (const line of lines) {
    const hm = /^(#{1,6})\s+(.*)$/.exec(line)
    const inHeading = Boolean(hm)
    if (hm) {
      headings.push({ level: hm[1]!.length, text: hm[2]!.trim() })
    }
    const scope = hm ? hm[2]! : line
    linkRe.lastIndex = 0
    let m: RegExpExecArray | null
    while ((m = linkRe.exec(scope)) !== null) {
      links.push({ anchor: m[1]!.trim(), url: m[2]!.trim(), inHeading })
    }
  }
  return { headings, links }
}

/** First ATX `# Heading` in markdown, or null. */
export function firstMarkdownH1(markdown: string): string | null {
  const h1 = parseMarkdownStructure(markdown).headings.find(h => h.level === 1)
  const text = h1?.text?.trim()
  return text ? text.slice(0, 200) : null
}

const BLANK_TEXT_TITLES = new Set([
  '',
  'untitled',
  'без названия',
  'без назви',
])

export function isBlankTextDocumentTitle(title: string | null | undefined): boolean {
  return BLANK_TEXT_TITLES.has((title ?? '').trim().toLowerCase())
}

/** Prefer explicit title; if blank/untitled, use first H1 from body. */
export function resolveTextDocumentTitle(
  title: string | null | undefined,
  bodyMarkdown: string,
): string {
  const trimmed = (title ?? '').trim()
  if (!isBlankTextDocumentTitle(trimmed)) return trimmed.slice(0, 200)
  return firstMarkdownH1(bodyMarkdown) || trimmed || 'Untitled'
}

function volumeReport(zbp: number, brief: TextBriefPayload): TextCheckReport['volume'] {
  const vol = brief.volume
  if (!vol) {
    return { zbp, status: 'unset', min: null, max: null, delta: null }
  }
  let min = vol.min ?? null
  let max = vol.max ?? null
  if (vol.target != null && min == null && max == null) {
    const tol = Math.max(1, Math.round(vol.target * 0.05))
    min = vol.target - tol
    max = vol.target + tol
  }
  let status: TextCheckReport['volume']['status'] = 'ok'
  let delta: number | null = null
  if (min != null && zbp < min) {
    status = 'low'
    delta = zbp - min
  }
  else if (max != null && zbp > max) {
    status = 'high'
    delta = zbp - max
  }
  return { zbp, status, min, max, delta }
}

function keywordsReport(plainLower: string, keywords: string[]): TextCheckReport['keywords'] {
  const items = keywords.map((phrase) => {
    const exact = softNormalize(phrase)
    const exactCount = countOccurrences(plainLower, exact)
    let softCount = exactCount
    if (exactCount === 0) {
      for (const v of softVariants(phrase)) {
        softCount = Math.max(softCount, countOccurrences(plainLower, v))
      }
    }
    return {
      phrase,
      exactCount,
      softCount,
      found: softCount > 0,
    }
  })
  const missing = items.filter(i => !i.found).map(i => i.phrase)
  return {
    items,
    missing,
    foundCount: items.filter(i => i.found).length,
    total: items.length,
  }
}

function lsiReport(plainLower: string, lsi: string[]): TextCheckReport['lsi'] {
  const items = lsi.map((phrase) => {
    const variants = softVariants(phrase)
    const found = variants.some(v => plainLower.includes(v))
    return { phrase, found }
  })
  return {
    items,
    foundCount: items.filter(i => i.found).length,
    total: items.length,
  }
}

function nauseaReport(words: string[], locale: TextCheckLocale): TextCheckReport['nausea'] {
  const stop = STOPWORDS[locale]
  const freq = new Map<string, number>()
  for (const w of words) {
    freq.set(w, (freq.get(w) ?? 0) + 1)
  }
  let fMax = 0
  for (const c of freq.values()) fMax = Math.max(fMax, c)
  const classic = trunc2(Math.sqrt(fMax))

  const significant = words.filter(w => w.length >= 3 && !stop.has(w))
  const sigFreq = new Map<string, number>()
  for (const w of significant) {
    sigFreq.set(w, (sigFreq.get(w) ?? 0) + 1)
  }
  const topSig = [...sigFreq.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  const topN = topSig.slice(0, 10)
  const topSum = topN.reduce((s, [, c]) => s + c, 0)
  const academic = words.length === 0 ? 0 : trunc2((100 * topSum) / words.length)

  const core = words.filter(w => w.length >= 3 && !stop.has(w))
  const waterPct = words.length === 0 ? 0 : Math.trunc(((words.length - core.length) / words.length) * 100)

  const allTop = [...freq.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 15)
    .map(([word, count]) => ({
      word,
      count,
      densityPct: words.length === 0 ? 0 : trunc2((100 * count) / words.length),
    }))

  return {
    classic,
    academic,
    waterPct,
    wordCount: words.length,
    coreWordCount: core.length,
    topWords: allTop,
  }
}

function normalizeHeadingText(t: string): string {
  return softNormalize(t).replace(/[«»""„]/g, '')
}

function structureReport(
  expected: TextStructureHeading[],
  found: MdHeading[],
): TextCheckReport['structure'] {
  const used = new Set<number>()
  const missing: TextStructureHeading[] = []
  for (const exp of expected) {
    const idx = found.findIndex(
      (f, i) => !used.has(i) && f.level === exp.level && normalizeHeadingText(f.text) === normalizeHeadingText(exp.text),
    )
    if (idx === -1) missing.push(exp)
    else used.add(idx)
  }
  const extra = found
    .filter((f, i) => f.level <= 3 && !used.has(i))
    .map(f => ({ level: f.level, text: f.text }))
  const h1Count = found.filter(f => f.level === 1).length
  const ok = missing.length === 0 && (expected.length === 0 || h1Count === 1)
  return {
    expected,
    found: found.map(f => ({ level: f.level, text: f.text })),
    missing,
    extra,
    h1Count,
    ok,
  }
}

function anchorsReport(
  expected: TextAnchorPair[],
  found: MdLink[],
): TextCheckReport['anchors'] {
  const items: TextCheckReport['anchors']['items'] = []
  const usedFound = new Set<number>()

  for (const exp of expected) {
    const sameAnchor = found
      .map((f, i) => ({ f, i }))
      .filter(({ f, i }) => !usedFound.has(i) && softNormalize(f.anchor) === softNormalize(exp.anchor))

    if (sameAnchor.length === 0) {
      items.push({
        anchor: exp.anchor,
        expectedUrl: exp.url,
        foundUrl: null,
        status: 'missing',
      })
      continue
    }

    const exactUrl = sameAnchor.find(({ f }) => f.url === exp.url)
    const pick = exactUrl ?? sameAnchor[0]!
    usedFound.add(pick.i)

    if (pick.f.inHeading) {
      items.push({
        anchor: exp.anchor,
        expectedUrl: exp.url,
        foundUrl: pick.f.url,
        status: 'in_heading',
      })
    }
    else if (pick.f.url !== exp.url) {
      items.push({
        anchor: exp.anchor,
        expectedUrl: exp.url,
        foundUrl: pick.f.url,
        status: 'wrong_url',
      })
    }
    else {
      items.push({
        anchor: exp.anchor,
        expectedUrl: exp.url,
        foundUrl: pick.f.url,
        status: 'matched',
      })
    }

    // duplicates of same expected pair
    for (const rest of sameAnchor) {
      if (usedFound.has(rest.i)) continue
      if (rest.f.url === exp.url) {
        usedFound.add(rest.i)
        items.push({
          anchor: exp.anchor,
          expectedUrl: exp.url,
          foundUrl: rest.f.url,
          status: 'duplicate',
        })
      }
    }
  }

  for (const [i, f] of found.entries()) {
    if (usedFound.has(i)) continue
    items.push({
      anchor: f.anchor,
      expectedUrl: null,
      foundUrl: f.url,
      status: f.inHeading ? 'in_heading' : 'extra',
    })
  }

  const matched = items.filter(i => i.status === 'matched').length
  const hasProblem = items.some(i =>
    i.status === 'missing'
    || i.status === 'wrong_url'
    || i.status === 'in_heading'
    || i.status === 'duplicate'
    || (expected.length > 0 && i.status === 'extra'),
  )
  return {
    items,
    ok: !hasProblem && matched === expected.length,
  }
}

function guessLocale(words: string[]): TextCheckLocale | null {
  if (words.length < 8) return null
  const sample = words.slice(0, 400)
  let uk = 0
  let ru = 0
  let en = 0
  for (const w of sample) {
    if (/[іїєґ]/.test(w) || STOPWORDS.uk.has(w)) uk += 1
    if (/[ыэёъ]/.test(w) || STOPWORDS.ru.has(w)) ru += 1
    if (/^[a-z]+(?:'[a-z]+)?$/.test(w) || STOPWORDS.en.has(w)) en += 1
  }
  const max = Math.max(uk, ru, en)
  if (max === 0) return null
  if (uk === max) return 'uk'
  if (ru === max) return 'ru'
  return 'en'
}

function aiRiskReport(plain: string, words: string[], locale: TextCheckLocale): TextCheckReport['aiRisk'] {
  const reasons: string[] = []
  let score = 0

  const sentences = plain
    .split(/[.!?…]+/)
    .map(s => s.trim())
    .filter(s => s.length > 20)
  const lengths = sentences.map(s => tokenizeWords(s).length).filter(n => n > 0)

  if (lengths.length >= 4) {
    const mean = lengths.reduce((a, b) => a + b, 0) / lengths.length
    const variance = lengths.reduce((a, b) => a + (b - mean) ** 2, 0) / lengths.length
    const std = Math.sqrt(variance)
    const cv = mean === 0 ? 0 : std / mean
    if (cv < 0.25) {
      score += 25
      reasons.push('low_sentence_burstiness')
    }
    else if (cv < 0.35) {
      score += 12
      reasons.push('moderate_sentence_uniformity')
    }
  }

  const unique = new Set(words)
  const ttr = words.length === 0 ? 1 : unique.size / words.length
  if (words.length >= 80 && ttr < 0.35) {
    score += 20
    reasons.push('low_lexical_diversity')
  }
  else if (words.length >= 80 && ttr < 0.45) {
    score += 10
    reasons.push('moderate_lexical_diversity')
  }

  const lower = plain.toLowerCase()
  let phraseHits = 0
  for (const p of AI_PHRASES[locale]) {
    if (lower.includes(p)) phraseHits += 1
  }
  if (phraseHits >= 3) {
    score += 30
    reasons.push('ai_stock_phrases')
  }
  else if (phraseHits >= 1) {
    score += 12 * phraseHits
    reasons.push('some_stock_phrases')
  }

  // very even paragraph lengths
  const paras = plain.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean)
  if (paras.length >= 4) {
    const pLens = paras.map(p => p.length)
    const pMean = pLens.reduce((a, b) => a + b, 0) / pLens.length
    const pStd = Math.sqrt(pLens.reduce((a, b) => a + (b - pMean) ** 2, 0) / pLens.length)
    if (pMean > 0 && pStd / pMean < 0.2) {
      score += 15
      reasons.push('uniform_paragraphs')
    }
  }

  return { score: Math.min(100, score), reasons }
}

function countImages(markdown: string): number {
  const m = markdown.match(/!\[[^\]]*\]\([^)]+\)|<img\b/gi)
  return m?.length ?? 0
}

function countParagraphs(markdown: string): number {
  return markdown
    .replace(/\r\n/g, '\n')
    .split(/\n\s*\n/)
    .map(p => p.trim())
    .filter(p => p.length > 0 && !/^#{1,6}\s/.test(p))
    .length
}

function languageReport(plain: string, words: string[]): TextCheckReport['language'] {
  const issues: TextCheckReport['language']['issues'] = []
  if (words.length === 0) {
    return { score: 0, issues: [{ type: 'empty', message: 'empty' }] }
  }
  if (/\s{2,}/.test(plain)) {
    issues.push({ type: 'double_space', message: 'double_space' })
  }
  if (/([.!?…]){3,}/.test(plain)) {
    issues.push({ type: 'punct', message: 'excess_punctuation' })
  }
  for (let i = 1; i < words.length; i += 1) {
    if (words[i] === words[i - 1] && (words[i]?.length ?? 0) > 2) {
      issues.push({ type: 'repeat_word', message: 'repeat_word', excerpt: words[i] })
      break
    }
  }
  const sentences = plain.split(/[.!?…]+/).map(s => s.trim()).filter(Boolean)
  for (const s of sentences) {
    if (tokenizeWords(s).length > 40) {
      issues.push({ type: 'long_sentence', message: 'long_sentence', excerpt: s.slice(0, 80) })
      break
    }
  }
  if (/[а-яА-ЯёЁіІїЇєЄґҐ]/.test(plain) && /[a-zA-Z]{4,}/.test(plain)) {
    const cyr = (plain.match(/[а-яА-ЯёЁіІїЇєЄґҐ]/g) ?? []).length
    const lat = (plain.match(/[a-zA-Z]/g) ?? []).length
    if (cyr > 40 && lat > 40 && Math.min(cyr, lat) / Math.max(cyr, lat) > 0.25) {
      issues.push({ type: 'mixed_script', message: 'mixed_script' })
    }
  }
  const score = Math.max(0, 100 - issues.length * 18)
  return { score, issues }
}

function readabilityScore(words: string[], plain: string): number {
  if (words.length === 0) return 0
  const sentences = Math.max(1, plain.split(/[.!?…]+/).filter(s => s.trim().length > 0).length)
  const avg = words.length / sentences
  // Prefer ~12–22 words/sentence
  if (avg >= 12 && avg <= 22) return 100
  if (avg < 8 || avg > 35) return 40
  if (avg < 12) return 70 + Math.round(((avg - 8) / 4) * 30)
  return Math.max(40, 100 - Math.round((avg - 22) * 4))
}

function originalityReport(
  words: string[],
  sources: TextCheckPayload['sources'],
): TextCheckReport['originality'] {
  const list = sources ?? []
  const withText = list.filter(s => (s.text ?? '').trim().length > 40)
  if (words.length === 0) {
    return { score: 0, overlapPct: 0, comparedSources: withText.length, flagship: [] }
  }
  if (words.length < 20 || withText.length === 0) {
    return { score: 100, overlapPct: 0, comparedSources: withText.length, flagship: [] }
  }
  const grams = new Set<string>()
  for (let i = 0; i < words.length - 2; i += 1) {
    grams.add(`${words[i]} ${words[i + 1]} ${words[i + 2]}`)
  }
  let hit = 0
  const flagship: string[] = []
  for (const g of grams) {
    for (const src of withText) {
      const srcWords = tokenizeWords(src.text)
      const blob = srcWords.join(' ')
      if (blob.includes(g)) {
        hit += 1
        if (flagship.length < 5) flagship.push(g)
        break
      }
    }
  }
  const overlapPct = trunc2((100 * hit) / Math.max(grams.size, 1))
  const score = Math.max(0, Math.min(100, Math.round(100 - overlapPct * 1.5)))
  return { score, overlapPct, comparedSources: withText.length, flagship }
}

function structureTargets(
  markdown: string,
  words: string[],
  headings: { level: number; text: string }[],
  brief: TextBriefPayload,
): TextCheckReport['targets'] {
  const wordCount = words.length
  let minW = 300
  let maxW = 2500
  if (brief.volume?.min != null) minW = Math.max(50, Math.round(brief.volume.min / 5))
  if (brief.volume?.max != null) maxW = Math.max(minW, Math.round(brief.volume.max / 5))
  if (brief.volume?.target != null && brief.volume.min == null) {
    minW = Math.round((brief.volume.target * 0.95) / 5)
    maxW = Math.round((brief.volume.target * 1.05) / 5)
  }
  const headingCount = headings.filter(h => h.level <= 3).length
  const expectedHeadings = brief.structure.length
  const hMin = expectedHeadings > 0 ? expectedHeadings : 3
  const hMax = expectedHeadings > 0 ? Math.max(expectedHeadings, expectedHeadings + 6) : 15
  const paragraphs = countParagraphs(markdown)
  const images = countImages(markdown)
  const readMinutes = trunc2(wordCount / 200)
  return {
    words: { value: wordCount, min: minW, max: maxW, ok: wordCount >= minW && wordCount <= maxW },
    headings: { value: headingCount, min: hMin, max: hMax, ok: headingCount >= hMin && headingCount <= hMax },
    paragraphs: { value: paragraphs, min: 5, max: 40, ok: paragraphs >= 5 && paragraphs <= 40 },
    images: { value: images, min: 0, max: 12, ok: images <= 12 },
    readMinutes,
  }
}

function metaReport(meta: TextCheckPayload['meta']): TextCheckReport['meta'] {
  const title = meta?.title ?? ''
  const description = meta?.description ?? ''
  const slug = meta?.slug ?? ''
  const titleLen = title.trim().length
  const descriptionLen = description.trim().length
  return {
    titleLen,
    descriptionLen,
    slugSet: slug.trim().length > 0,
    titleOk: titleLen >= 30 && titleLen <= 60,
    descriptionOk: descriptionLen >= 70 && descriptionLen <= 160,
  }
}

function publishReadiness(input: {
  meta: TextCheckReport['meta']
  structure: TextCheckReport['structure']
  words: number
  images: number
  imageAltsOk: boolean
}): TextCheckReport['publish'] {
  const items: TextCheckReport['publish']['items'] = [
    {
      id: 'seo_title',
      ok: input.meta.titleOk,
      detail: `${input.meta.titleLen} chars`,
    },
    {
      id: 'meta_description',
      ok: input.meta.descriptionOk,
      detail: input.meta.descriptionLen ? `${input.meta.descriptionLen} chars` : 'not set',
    },
    {
      id: 'slug',
      ok: input.meta.slugSet,
      detail: input.meta.slugSet ? 'set' : 'not set',
    },
    {
      id: 'h1',
      ok: input.structure.h1Count === 1,
      detail: `${input.structure.h1Count} found`,
    },
    {
      id: 'min_words',
      ok: input.words >= 300,
      detail: `${input.words} words`,
    },
    {
      id: 'image_alts',
      ok: input.imageAltsOk,
      detail: input.images === 0 ? 'no images' : input.imageAltsOk ? 'ok' : 'missing alt',
    },
    {
      id: 'schema',
      ok: true,
      detail: 'ok',
    },
  ]
  return {
    passed: items.filter(i => i.ok).length,
    total: items.length,
    items,
  }
}

function compositeScore(parts: {
  volume: TextCheckReport['volume']
  keywords: TextCheckReport['keywords']
  structure: TextCheckReport['structure']
  anchors: TextCheckReport['anchors']
  nausea: TextCheckReport['nausea']
  language: TextCheckReport['language']
  meta: TextCheckReport['meta']
  publish: TextCheckReport['publish']
}): number {
  // Empty editor must not look “green” — no free points for missing requirements.
  if (parts.nausea.wordCount === 0) return 0

  let score = 0
  let weight = 0
  const add = (v: number, w: number) => {
    score += v * w
    weight += w
  }
  add(
    parts.volume.zbp === 0
      ? 0
      : parts.volume.status === 'ok' || parts.volume.status === 'unset'
        ? 100
        : 40,
    1.2,
  )
  add(
    parts.keywords.total === 0
      ? 50
      : Math.round((100 * parts.keywords.foundCount) / parts.keywords.total),
    1.5,
  )
  add(parts.structure.ok ? 100 : 50, 1.2)
  add(parts.anchors.ok ? 100 : 45, 1)
  const classicOk = parts.nausea.classic <= 7
  const academicOk = parts.nausea.academic <= 15
  add(classicOk && academicOk ? 100 : classicOk || academicOk ? 70 : 40, 0.8)
  add(parts.language.score, 1)
  add(parts.publish.total === 0 ? 0 : Math.round((100 * parts.publish.passed) / parts.publish.total), 1.3)
  add(
    (parts.meta.titleOk ? 40 : 0) + (parts.meta.descriptionOk ? 40 : 0) + (parts.meta.slugSet ? 20 : 0),
    0.8,
  )
  return Math.round(score / Math.max(weight, 1))
}

export function runTextCheck(payload: TextCheckPayload): TextCheckReport {
  const brief = payload.brief
  const markdown = payload.markdown ?? ''
  const zbp = countZbp(markdown)
  const plain = markdownToPlainForZbp(markdown)
  const plainLower = softNormalize(plain)
  const words = tokenizeWords(plain)
  const { headings, links } = parseMarkdownStructure(markdown)
  const volume = volumeReport(zbp, brief)
  const keywords = keywordsReport(plainLower, brief.keywords)
  const lsi = lsiReport(plainLower, brief.lsi)
  const checkLocale = resolveCheckLocale(brief.locale)
  const nausea = nauseaReport(words, checkLocale)
  const structure = structureReport(brief.structure, headings)
  const anchors = anchorsReport(brief.anchors, links)
  const guessed = guessLocale(words)
  const locale = {
    target: brief.locale,
    guessed,
    match: guessed == null ? null : resolveCheckLocale(brief.locale) === guessed,
  }
  const aiRisk = aiRiskReport(plain, words, checkLocale)
  const language = languageReport(plain, words)
  const readability = readabilityScore(words, plain)
  const originality = originalityReport(words, payload.sources)
  const targets = structureTargets(markdown, words, headings, brief)
  const meta = metaReport(payload.meta)
  const images = countImages(markdown)
  const imageAltsOk = !/!\[[\s]*\]\(/.test(markdown)
  const publish = publishReadiness({
    meta,
    structure,
    words: words.length,
    images,
    imageAltsOk,
  })
  const emptyDoc = words.length === 0
  const seoGauge = emptyDoc
    ? 0
    : Math.round(
      (
        (keywords.total === 0 ? 50 : (100 * keywords.foundCount) / keywords.total)
        + (structure.ok ? 100 : 45)
        + (meta.titleOk ? 100 : 40)
        + (meta.descriptionOk ? 100 : 40)
      ) / 4,
    )
  const score = compositeScore({
    volume,
    keywords,
    structure,
    anchors,
    nausea,
    language,
    meta,
    publish,
  })

  return {
    volume,
    keywords,
    lsi,
    nausea,
    structure,
    anchors,
    locale,
    aiRisk,
    score,
    gauges: {
      spelling: { score: language.score },
      readability: { score: readability },
      seo: { score: seoGauge },
    },
    targets,
    language,
    originality,
    meta,
    publish,
  }
}

/** Build a paste-ready TZ block for an external LLM (prompt body + variables). */
export function formatTextBriefForCopy(brief: TextBriefPayload, promptPreamble?: string): string {
  const pageTypeLabel: Record<TextBriefPayload['pageType'], string> = {
    linkbuilding: 'СТАТЬЯ ДЛЯ ЛИНКБИЛДИНГА',
    commercial_category: 'КОММЕРЧЕСКАЯ КАТЕГОРИЯ',
    informational: 'ИНФОРМАЦИОННАЯ СТАТЬЯ',
    brand: 'СТРАНИЦА БРЕНДА',
    product: 'КАРТОЧКА ТОВАРА',
  }

  const volumeLine = (() => {
    if (!brief.volume) return '—'
    if (brief.volume.min != null && brief.volume.max != null) {
      return `${brief.volume.min}-${brief.volume.max}`
    }
    if (brief.volume.target != null) return String(brief.volume.target)
    if (brief.volume.min != null) return `от ${brief.volume.min}`
    if (brief.volume.max != null) return `до ${brief.volume.max}`
    return '—'
  })()

  const structureLines = brief.structure
    .map(h => `H${h.level}: ${h.text}`)
    .join('\n')

  const anchorsLines = brief.anchors
    .map(a => `- [${a.anchor}](${a.url})`)
    .join('\n')

  const vars = [
    '## 7. Переменные для генерации',
    '',
    '### Язык текста',
    '',
    brief.locale,
    '',
    '### Тип страницы',
    '',
    `[${pageTypeLabel[brief.pageType]}]`,
    '',
    '### Тема',
    brief.topic || '—',
    '',
    '### ключевые слова',
    brief.keywords.join('\n') || '—',
    '',
    '### LSI и тематическая семантика',
    brief.lsi.join('\n') || '—',
    '',
    '### Целевой объём (знаков без пробелов)',
    volumeLine,
    '',
    '### Структура',
    structureLines || '—',
    '',
    '### Ссылки (анкор + URL)',
    anchorsLines || '—',
    '',
    '### Дополнительные требования',
    brief.extraRequirements || '—',
  ].join('\n')

  if (promptPreamble?.trim()) {
    return `${promptPreamble.trim()}\n\n\n${vars}`
  }
  return vars
}
