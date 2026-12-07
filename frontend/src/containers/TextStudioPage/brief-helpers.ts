import type {
  TextAnchorPair,
  TextBriefPayload,
  TextPageType,
  TextStructureHeading,
  TextVolumeTarget,
} from '@seo/shared'
import { formatTextBriefForCopy } from '@seo/shared'

export const EMPTY_BRIEF: TextBriefPayload = {
  locale: 'ru',
  pageType: 'informational',
  topic: '',
  keywords: [],
  lsi: [],
  volume: undefined,
  structure: [],
  anchors: [],
  extraRequirements: '',
}

export function linesToList(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean)
}

export function listToLines(list: string[]): string {
  return list.join('\n')
}

export function parseVolume(text: string): TextVolumeTarget | undefined {
  const raw = text.trim()
  if (!raw) return undefined
  const range = /^(\d+)\s*[-–—]\s*(\d+)$/.exec(raw)
  if (range) {
    return { min: Number(range[1]), max: Number(range[2]) }
  }
  if (/^\d+$/.test(raw)) {
    return { target: Number(raw) }
  }
  return undefined
}

export function formatVolume(vol: TextVolumeTarget | undefined): string {
  if (!vol) return ''
  if (vol.min != null && vol.max != null) return `${vol.min}-${vol.max}`
  if (vol.target != null) return String(vol.target)
  if (vol.min != null) return String(vol.min)
  if (vol.max != null) return String(vol.max)
  return ''
}

export function parseStructure(text: string): TextStructureHeading[] {
  const out: TextStructureHeading[] = []
  for (const line of linesToList(text)) {
    const labeled = /^(?:H|h|Н|н)?([123])\s*[:.\-–—]\s*(.+)$/.exec(line)
    if (labeled) {
      out.push({ level: Number(labeled[1]) as 1 | 2 | 3, text: labeled[2]!.trim() })
      continue
    }
    const hashes = /^(#{1,3})\s+(.+)$/.exec(line)
    if (hashes) {
      out.push({
        level: Math.min(3, hashes[1]!.length) as 1 | 2 | 3,
        text: hashes[2]!.trim(),
      })
    }
  }
  return out
}

export function formatStructure(items: TextStructureHeading[]): string {
  return items.map(h => `H${h.level}: ${h.text}`).join('\n')
}

export function parseAnchors(text: string): TextAnchorPair[] {
  const out: TextAnchorPair[] = []
  for (const line of linesToList(text)) {
    const md = /^\[([^\]]+)\]\((https?:[^)]+)\)$/.exec(line)
    if (md) {
      out.push({ anchor: md[1]!.trim(), url: md[2]!.trim() })
      continue
    }
    const pipe = /^(.+?)\s*[|｜]\s*(https?:\/\/\S+)$/.exec(line)
    if (pipe) {
      out.push({ anchor: pipe[1]!.trim(), url: pipe[2]!.trim() })
      continue
    }
    const tab = /^(.+?)\s+(https?:\/\/\S+)$/.exec(line)
    if (tab) {
      out.push({ anchor: tab[1]!.trim(), url: tab[2]!.trim() })
    }
  }
  return out
}

export function formatAnchors(items: TextAnchorPair[]): string {
  return items.map(a => `[${a.anchor}](${a.url})`).join('\n')
}

export function buildCopyPayload(brief: TextBriefPayload): string {
  return formatTextBriefForCopy(brief)
}

export const PAGE_TYPES: TextPageType[] = [
  'linkbuilding',
  'commercial_category',
  'informational',
  'brand',
  'product',
]
