import * as cheerio from 'cheerio'
import { normalizeUrl } from '../lib/url.js'
import type { FetchTransport } from '../transport/types.js'
import type { IndexCheckContext, IndexCheckProvider, IndexCheckResult } from './types.js'

const BLOCK_MARKERS = [
  'unusual traffic',
  'detected unusual traffic',
  'captcha',
  'g-recaptcha',
  'our systems have detected',
  'enable javascript',
  'enablejs',
  'httpservice/retry/enablejs',
  'before you continue to google',
  'consent.google.com',
  'recaptcha',
  '/sorry/index',
  'please click here if you are not redirected',
]

const NO_RESULT_MARKERS = [
  'did not match any documents',
  'не найдено ни одного документа',
  'не знайдено жодного документа',
  'no results found',
  'your search did not match',
  'по запросу ничего не найдено',
]

type Canonical = {
  href: string
  host: string
  path: string
}

function canonicalizeForMatch(raw: string): Canonical | null {
  const normalized = normalizeUrl(raw)
  if (!normalized) return null
  try {
    const u = new URL(normalized)
    const host = u.hostname.toLowerCase().replace(/^www\./, '')
    let path = u.pathname || '/'
    if (path.length > 1 && path.endsWith('/')) path = path.slice(0, -1)
    return { href: `https://${host}${path}`, host, path }
  }
  catch {
    return null
  }
}

function urlsMatch(target: Canonical, candidate: Canonical): boolean {
  if (target.host !== candidate.host) return false
  if (target.path === candidate.path) return true
  // Result sometimes points at a parent that still contains the full path as prefix
  if (candidate.path.startsWith(`${target.path}/`) || target.path.startsWith(`${candidate.path}/`)) {
    return target.path.length >= 2 && candidate.path.length >= 2
  }
  return false
}

function looksBlocked(status: number, body: string, finalUrl: string): boolean {
  if (status === 429 || status === 503) return true
  const lowerUrl = finalUrl.toLowerCase()
  if (lowerUrl.includes('/sorry/') || lowerUrl.includes('consent.google')) return true
  const lower = body.toLowerCase()
  return BLOCK_MARKERS.some(m => lower.includes(m))
}

function looksNoResults(body: string): boolean {
  const lower = body.toLowerCase()
  return NO_RESULT_MARKERS.some(m => lower.includes(m))
}

function unwrapGoogleHref(href: string): string | null {
  if (!href) return null
  if (href.startsWith('/url?') || href.includes('/url?')) {
    try {
      const u = new URL(href, 'https://www.google.com')
      const q = u.searchParams.get('q') || u.searchParams.get('url')
      if (q && (q.startsWith('http://') || q.startsWith('https://'))) return q
    }
    catch {
      return null
    }
  }
  if (href.startsWith('http://') || href.startsWith('https://')) {
    try {
      const host = new URL(href).hostname.toLowerCase()
      if (host.includes('google.') || host.includes('gstatic.') || host.includes('youtube.')) {
        return null
      }
      return href
    }
    catch {
      return null
    }
  }
  return null
}

/** Rebuild URL from Google cite breadcrumb like "www.example.com › path › id". */
function citeToUrl(text: string): string | null {
  const cleaned = text
    .replace(/\u203a/g, '/') // ›
    .replace(/>/g, '/')
    .replace(/\s+/g, '')
    .trim()
  if (!cleaned) return null
  const withScheme = cleaned.startsWith('http') ? cleaned : `https://${cleaned}`
  return canonicalizeForMatch(withScheme)?.href ?? null
}

function extractResultHrefs(html: string): string[] {
  const $ = cheerio.load(html)
  const hrefs: string[] = []
  const push = (raw: string | null | undefined) => {
    if (!raw) return
    const unwrapped = unwrapGoogleHref(raw) ?? (raw.startsWith('http') ? raw : null)
    if (!unwrapped) return
    if (!hrefs.includes(unwrapped)) hrefs.push(unwrapped)
  }

  // Prefer organic result containers; fall back to all anchors if containers missing
  const roots = $('#search a[href], #rso a[href]')
  const anchors = roots.length > 0 ? roots : $('a[href]')
  anchors.each((_, el) => {
    push($(el).attr('href'))
    push($(el).attr('data-href'))
  })

  // Breadcrumb / cite lines often survive bot HTML better than anchors
  $('cite').each((_, el) => {
    push(citeToUrl($(el).text()))
  })

  return hrefs
}

function buildSiteQuery(url: string): string {
  // Prefer the same form users verify with: site:https://host/path
  return `site:${url}`
}

export class SerpHtmlGoogleProvider implements IndexCheckProvider {
  readonly name = 'serp-html'

  constructor(
    private readonly transport: FetchTransport,
    private readonly opts: {
      timeoutMs: number
      userAgent: string
    },
  ) {}

  async check(url: string, _ctx?: IndexCheckContext): Promise<IndexCheckResult> {
    const target = canonicalizeForMatch(url)
    if (!target) {
      return {
        verdict: 'error',
        httpStatus: null,
        errorMessage: 'Invalid URL',
        provider: this.name,
      }
    }

    // gbv=1 prefers the HTML-only SERP when Google still serves it; site: matches
    // how users verify index presence in the browser.
    const siteQuery = buildSiteQuery(url)
    const queryUrl
      = `https://www.google.com/search?q=${encodeURIComponent(siteQuery)}&num=10&hl=en&pws=0&filter=0&gbv=1`

    const fetched = await this.transport.fetch(queryUrl, {
      timeoutMs: this.opts.timeoutMs,
      userAgent: this.opts.userAgent,
      maxRedirects: 5,
      headers: {
        Accept:
          'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9,ru;q=0.8',
        'Cache-Control': 'no-cache',
        Pragma: 'no-cache',
      },
    })

    if (!fetched.ok || fetched.status === 0) {
      return {
        verdict: 'error',
        httpStatus: fetched.status || null,
        errorMessage: fetched.errorMessage ?? 'SERP fetch failed',
        provider: this.name,
      }
    }

    if (looksBlocked(fetched.status, fetched.body, fetched.url || queryUrl)) {
      return {
        verdict: 'blocked',
        httpStatus: fetched.status,
        errorMessage: 'Google blocked or challenged the request (CAPTCHA / unusual traffic)',
        provider: this.name,
        rawSnippet: fetched.body.slice(0, 400),
      }
    }

    const hrefs = extractResultHrefs(fetched.body)
    const matched = hrefs.find((href) => {
      const c = canonicalizeForMatch(href)
      return c != null && urlsMatch(target, c)
    })

    if (matched) {
      return {
        verdict: 'found',
        httpStatus: fetched.status,
        provider: this.name,
        rawSnippet: matched,
      }
    }

    // Soft-empty / JS shell without organic results and without explicit "no documents"
    if (hrefs.length === 0 && !looksNoResults(fetched.body)) {
      const hasOrganicChrome
        = fetched.body.includes('id="search"')
          || fetched.body.includes('id="rso"')
          || fetched.body.includes('<cite')
      if (!hasOrganicChrome) {
        return {
          verdict: 'blocked',
          httpStatus: fetched.status,
          errorMessage: 'SERP HTML empty or JS challenge (not a real results page)',
          provider: this.name,
          rawSnippet: fetched.body.slice(0, 400),
        }
      }
    }

    return {
      verdict: 'not_found',
      httpStatus: fetched.status,
      provider: this.name,
      rawSnippet: looksNoResults(fetched.body)
        ? 'no-documents'
        : (hrefs[0] ?? fetched.body.slice(0, 200)),
    }
  }
}
