import { createHash } from 'node:crypto'
import * as cheerio from 'cheerio'
import {
  resolveContentSelector,
  type SitePageHeading,
  type SitePageHeadingsSummary,
  type SitePageHreflang,
  type SitePageImage,
  type SitePageImagesSummary,
  type SitePageLinksSummary,
  type SitePageOutgoingLink,
} from '@seo/shared'
import { parseRobotsSignals } from './parse-links.js'
import { hostnameOf, normalizeUrl } from './url.js'

const EXCERPT_MAX = 4000
const IMAGES_MAX = 200
const LINKS_MAX = 500
const HEADINGS_MAX = 200
const HREFLANG_MAX = 50

export type PageAuditFields = {
  title: string | null
  metaDescription: string | null
  h1: string | null
  canonical: string | null
  metaRobots: string | null
  xRobotsTag: string | null
  hreflang: SitePageHreflang[]
  imagesSummary: SitePageImagesSummary
  images: SitePageImage[]
  linksSummary: SitePageLinksSummary
  links: SitePageOutgoingLink[]
  headingsSummary: SitePageHeadingsSummary
  headings: SitePageHeading[]
  textHash: string | null
  textExcerpt: string | null
}

function collapseWs(value: string): string {
  return value.replace(/\s+/g, ' ').trim()
}

function parseRel(raw: string | undefined): string[] {
  if (!raw) return []
  return raw
    .toLowerCase()
    .split(/\s+/)
    .map(t => t.trim())
    .filter(Boolean)
}

function parseIntAttr(raw: string | undefined): number | null {
  if (!raw) return null
  const n = Number.parseInt(raw, 10)
  return Number.isFinite(n) && n > 0 ? n : null
}

function sameHost(a: string, b: string): boolean {
  const ha = hostnameOf(a).replace(/^www\./, '')
  const hb = hostnameOf(b).replace(/^www\./, '')
  return ha === hb
}

export function parsePageAudit(
  html: string,
  pageUrl: string,
  xRobotsTag: string | null,
  contentSelector?: string | null,
): PageAuditFields {
  const $ = cheerio.load(html)
  // keep a robots parse on original html before stripping scripts
  const robots = parseRobotsSignals(html, xRobotsTag)

  const title = collapseWs($('title').first().text()) || null
  const metaDescription =
    collapseWs($('meta[name="description"]').attr('content') ?? '') || null
  const h1 = collapseWs($('h1').first().text()) || null

  const canonicalRaw = $('link[rel="canonical"]').attr('href')?.trim() || null
  const canonicalAbs = canonicalRaw ? normalizeUrl(canonicalRaw, pageUrl) : null

  const hreflang: SitePageHreflang[] = []
  $('link[rel="alternate"][hreflang]').each((_, el) => {
    if (hreflang.length >= HREFLANG_MAX) return false
    const lang = ($(el).attr('hreflang') ?? '').trim()
    const hrefRaw = ($(el).attr('href') ?? '').trim()
    if (!lang || !hrefRaw) return
    const href = normalizeUrl(hrefRaw, pageUrl) ?? hrefRaw
    hreflang.push({ lang, href })
  })

  const imagesAll: SitePageImage[] = []
  let withAlt = 0
  let withoutAlt = 0
  $('img').each((_, el) => {
    const srcRaw = ($(el).attr('src') ?? $(el).attr('data-src') ?? '').trim()
    if (!srcRaw || srcRaw.startsWith('data:')) return
    const src = normalizeUrl(srcRaw, pageUrl) ?? srcRaw
    const altAttr = $(el).attr('alt')
    const hasAlt = altAttr !== undefined && collapseWs(altAttr).length > 0
    if (hasAlt) withAlt += 1
    else withoutAlt += 1
    if (imagesAll.length < IMAGES_MAX) {
      imagesAll.push({
        src,
        alt: hasAlt ? collapseWs(altAttr!) : (altAttr === undefined ? null : ''),
        hasAlt,
        width: parseIntAttr($(el).attr('width')),
        height: parseIntAttr($(el).attr('height')),
        bytes: null,
      })
    }
  })

  const seenHrefCount = new Map<string, number>()
  const linksAll: SitePageOutgoingLink[] = []
  let internal = 0
  let external = 0
  let dofollow = 0
  let nofollow = 0

  $('a[href]').each((_, el) => {
    const hrefRaw = ($(el).attr('href') ?? '').trim()
    if (!hrefRaw || hrefRaw.startsWith('#') || hrefRaw.toLowerCase().startsWith('javascript:')) return
    const href = normalizeUrl(hrefRaw, pageUrl)
    if (!href) return
    if (href.startsWith('mailto:') || href.startsWith('tel:')) return

    const rel = parseRel($(el).attr('rel'))
    const isDofollow = !rel.includes('nofollow')
    const type = sameHost(href, pageUrl) ? 'internal' : 'external'
    const prev = seenHrefCount.get(href) ?? 0
    const isDuplicate = prev > 0
    seenHrefCount.set(href, prev + 1)

    if (type === 'internal') internal += 1
    else external += 1
    if (isDofollow) dofollow += 1
    else nofollow += 1

    if (linksAll.length < LINKS_MAX) {
      linksAll.push({
        href,
        anchor: collapseWs($(el).text()),
        type,
        rel,
        isDofollow,
        isDuplicate,
      })
    }
  })

  const totalLinks = internal + external
  const uniqueHrefs = seenHrefCount.size
  const duplicate = Math.max(0, totalLinks - uniqueHrefs)

  const headings: SitePageHeading[] = []
  const headingsSummary: SitePageHeadingsSummary = {
    h1: 0, h2: 0, h3: 0, h4: 0, h5: 0, h6: 0,
  }
  $('h1, h2, h3, h4, h5, h6').each((_, el) => {
    const tag = (el as { tagName?: string }).tagName?.toLowerCase()
      ?? $(el).prop('tagName')?.toLowerCase()
      ?? ''
    const level = Number.parseInt(tag.replace('h', ''), 10)
    if (level < 1 || level > 6) return
    const key = `h${level}` as keyof SitePageHeadingsSummary
    headingsSummary[key] += 1
    if (headings.length < HEADINGS_MAX) {
      headings.push({ level, text: collapseWs($(el).text()) })
    }
  })

  // strip non-content for excerpt/hash
  $('script, style, noscript').remove()
  let contentText = $('body').text() || $.root().text()
  // Comma-separated CSS list supported (e.g. `h1, .seo-app-content`) — all matches, document order.
  const selector = resolveContentSelector(contentSelector)
  try {
    const scoped = $(selector)
    if (scoped.length > 0) {
      const parts: string[] = []
      scoped.each((_, el) => {
        const piece = collapseWs($(el).text())
        if (piece) parts.push(piece)
      })
      if (parts.length > 0) contentText = parts.join(' ')
    }
    // no matches → keep body fallback
  }
  catch {
    // invalid selector → fall back to body
  }
  const bodyText = collapseWs(contentText)
  const textExcerpt = bodyText ? bodyText.slice(0, EXCERPT_MAX) : null
  const textHash = bodyText
    ? createHash('sha256').update(bodyText).digest('hex')
    : null

  return {
    title,
    metaDescription,
    h1,
    canonical: canonicalAbs ?? canonicalRaw,
    metaRobots: robots.metaRobots,
    xRobotsTag,
    hreflang,
    imagesSummary: {
      total: withAlt + withoutAlt,
      withAlt,
      withoutAlt,
    },
    images: imagesAll,
    linksSummary: {
      total: totalLinks,
      internal,
      external,
      dofollow,
      nofollow,
      duplicate,
    },
    links: linksAll,
    headingsSummary,
    headings,
    textHash,
    textExcerpt,
  }
}
