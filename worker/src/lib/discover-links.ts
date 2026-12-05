import type { LinkDiscoverMatch } from '@seo/shared'
import * as cheerio from 'cheerio'
import { hostnameOf, normalizeUrl } from './url.js'

export type DiscoverProject = {
  id: string
  name: string
  domain: string
}

function stripWww(host: string): string {
  return host.toLowerCase().replace(/^www\./, '')
}

function normalizeDomain(domain: string): string {
  return stripWww(
    domain
      .replace(/^https?:\/\//i, '')
      .replace(/\/$/, '')
      .toLowerCase(),
  )
}

export function hostMatchesDomain(hostname: string, domain: string): boolean {
  const h = stripWww(hostname)
  const d = normalizeDomain(domain)
  return h === d || h.endsWith(`.${d}`)
}

function suggestedHomeUrl(domain: string): string {
  const d = domain.replace(/^https?:\/\//i, '').replace(/\/$/, '')
  return `https://${d}`
}

function textMentionsDomain(text: string, domain: string): boolean {
  const d = normalizeDomain(domain)
  const lower = text.toLowerCase()
  if (lower.includes(d)) return true
  if (lower.includes(`www.${d}`)) return true
  return false
}

type AnchorHit = {
  href: string
  anchor: string
  hrefMatches: boolean
  textMentions: boolean
}

function collectAnchors(
  html: string,
  pageUrl: string,
  domain: string,
): AnchorHit[] {
  const $ = cheerio.load(html)
  const hits: AnchorHit[] = []

  $('a[href]').each((_, el) => {
    const hrefRaw = $(el).attr('href')
    if (!hrefRaw) return
    const href = normalizeUrl(hrefRaw, pageUrl)
    if (!href) return
    const anchor = $(el).text().replace(/\s+/g, ' ').trim()
    const host = hostnameOf(href)
    hits.push({
      href,
      anchor,
      hrefMatches: hostMatchesDomain(host, domain),
      textMentions: textMentionsDomain(anchor, domain) || textMentionsDomain(hrefRaw, domain),
    })
  })

  return hits
}

/** Extract bare URLs containing the project domain from raw HTML/text. */
function findBareDomainUrls(html: string, domain: string): string[] {
  const d = normalizeDomain(domain)
  const re = new RegExp(
    `https?:\\/\\/(?:www\\.)?${d.replace(/\./g, '\\.')}[^\\s"'<>]*`,
    'gi',
  )
  const found = new Set<string>()
  for (const m of html.matchAll(re)) {
    const normalized = normalizeUrl(m[0]!)
    if (normalized) found.add(normalized)
  }
  return [...found]
}

export function discoverProjectMatches(
  html: string,
  pageUrl: string,
  projects: DiscoverProject[],
): LinkDiscoverMatch[] {
  const plainText = cheerio.load(html).root().text().replace(/\s+/g, ' ')
  const matches: LinkDiscoverMatch[] = []

  for (const project of projects) {
    const anchors = collectAnchors(html, pageUrl, project.domain)
    const linkHit = anchors.find(a => a.hrefMatches)
    if (linkHit) {
      matches.push({
        projectId: project.id,
        projectName: project.name,
        projectDomain: project.domain,
        matchKind: 'link',
        foundHref: linkHit.href,
        suggestedTargetUrl: linkHit.href,
        expectedAnchor: linkHit.anchor || null,
      })
      continue
    }

    const swapped = anchors.find(a => !a.hrefMatches && a.textMentions)
    if (swapped) {
      const bare = findBareDomainUrls(html, project.domain)[0]
      matches.push({
        projectId: project.id,
        projectName: project.name,
        projectDomain: project.domain,
        matchKind: 'swapped',
        foundHref: swapped.href,
        suggestedTargetUrl: bare ?? suggestedHomeUrl(project.domain),
        expectedAnchor: swapped.anchor || null,
      })
      continue
    }

    const bareUrls = findBareDomainUrls(html, project.domain)
    if (bareUrls.length > 0 || textMentionsDomain(plainText, project.domain) || textMentionsDomain(html, project.domain)) {
      matches.push({
        projectId: project.id,
        projectName: project.name,
        projectDomain: project.domain,
        matchKind: 'mention',
        foundHref: bareUrls[0] ?? null,
        suggestedTargetUrl: bareUrls[0] ?? suggestedHomeUrl(project.domain),
        expectedAnchor: null,
      })
    }
  }

  return matches
}
