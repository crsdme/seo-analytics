import * as cheerio from 'cheerio'
import { normalizeUrl, urlsMatch } from './url.js'

export type FoundAnchor = {
  href: string
  anchor: string
  rel: string[]
  isDofollow: boolean
}

export type RobotsSignals = {
  metaRobots: string | null
  isIndexable: boolean
}

function parseRel(raw: string | undefined): string[] {
  if (!raw) return []
  return raw
    .toLowerCase()
    .split(/\s+/)
    .map(t => t.trim())
    .filter(Boolean)
}

export function findTargetLink(
  html: string,
  pageUrl: string,
  targetUrl: string,
): FoundAnchor | null {
  const $ = cheerio.load(html)
  let match: FoundAnchor | null = null

  $('a[href]').each((_, el) => {
    const hrefRaw = $(el).attr('href')
    if (!hrefRaw) return
    const href = normalizeUrl(hrefRaw, pageUrl)
    if (!href) return
    if (urlsMatch(href, targetUrl)) {
      const rel = parseRel($(el).attr('rel'))
      match = {
        href,
        anchor: $(el).text().replace(/\s+/g, ' ').trim(),
        rel,
        isDofollow: !rel.includes('nofollow'),
      }
      return false
    }
  })

  return match
}

export function parseRobotsSignals(html: string, xRobotsTag: string | null): RobotsSignals {
  const $ = cheerio.load(html)
  const metas: string[] = []
  $('meta[name]').each((_, el) => {
    const name = ($(el).attr('name') ?? '').toLowerCase()
    if (name === 'robots' || name === 'googlebot') {
      const content = ($(el).attr('content') ?? '').trim()
      if (content) metas.push(content)
    }
  })
  const metaRobots = metas.length > 0 ? metas.join(', ') : null
  const combined = [metaRobots, xRobotsTag].filter(Boolean).join(', ').toLowerCase()
  const isIndexable = !/\bnoindex\b/.test(combined)
  return { metaRobots, isIndexable }
}
