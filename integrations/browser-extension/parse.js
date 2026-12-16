/**
 * Injected into the active tab via chrome.scripting.executeScript({ func }).
 * Mirrors worker parse-page-audit fields readable from the live DOM (no API).
 */
function parseLivePage() {
  const EXCERPT_MAX = 4000
  const IMAGES_MAX = 200
  const LINKS_MAX = 500
  const HEADINGS_MAX = 200
  const HREFLANG_MAX = 50

  function collapseWs(value) {
    return String(value || '').replace(/\s+/g, ' ').trim()
  }

  function parseRel(raw) {
    if (!raw) return []
    return String(raw)
      .toLowerCase()
      .split(/\s+/)
      .map(t => t.trim())
      .filter(Boolean)
  }

  function parseIntAttr(raw) {
    if (raw == null || raw === '') return null
    const n = Number.parseInt(String(raw), 10)
    return Number.isFinite(n) && n > 0 ? n : null
  }

  function absUrl(raw, base) {
    try {
      return new URL(raw, base).href
    }
    catch {
      return null
    }
  }

  function hostnameOf(url) {
    try {
      return new URL(url).hostname.replace(/^www\./, '').toLowerCase()
    }
    catch {
      return ''
    }
  }

  function sameHost(a, b) {
    return hostnameOf(a) === hostnameOf(b)
  }

  const pageUrl = location.href
  const title = collapseWs(document.title) || null

  const descEl = document.querySelector('meta[name="description" i]')
  const metaDescription = collapseWs(descEl?.getAttribute('content') || '') || null

  const h1El = document.querySelector('h1')
  const h1 = collapseWs(h1El?.textContent || '') || null

  const canonicalEl = document.querySelector('link[rel="canonical" i]')
  const canonicalRaw = canonicalEl?.getAttribute('href')?.trim() || null
  const canonical = canonicalRaw ? (absUrl(canonicalRaw, pageUrl) || canonicalRaw) : null

  const robotsEl = document.querySelector('meta[name="robots" i]')
  const metaRobots = collapseWs(robotsEl?.getAttribute('content') || '') || null

  const hreflang = []
  document.querySelectorAll('link[rel="alternate" i][hreflang]').forEach((el) => {
    if (hreflang.length >= HREFLANG_MAX) return
    const lang = (el.getAttribute('hreflang') || '').trim()
    const hrefRaw = (el.getAttribute('href') || '').trim()
    if (!lang || !hrefRaw) return
    hreflang.push({ lang, href: absUrl(hrefRaw, pageUrl) || hrefRaw })
  })

  let withAlt = 0
  let withoutAlt = 0
  const images = []
  document.querySelectorAll('img').forEach((el) => {
    const srcRaw = (el.getAttribute('src') || el.getAttribute('data-src') || '').trim()
    if (!srcRaw || srcRaw.startsWith('data:')) return
    const src = absUrl(srcRaw, pageUrl) || srcRaw
    const altAttr = el.getAttribute('alt')
    const hasAlt = altAttr !== null && collapseWs(altAttr).length > 0
    if (hasAlt) withAlt += 1
    else withoutAlt += 1
    if (images.length < IMAGES_MAX) {
      images.push({
        src,
        alt: hasAlt ? collapseWs(altAttr) : (altAttr === null ? null : ''),
        hasAlt,
        width: el.naturalWidth || parseIntAttr(el.getAttribute('width')),
        height: el.naturalHeight || parseIntAttr(el.getAttribute('height')),
      })
    }
  })

  const seenHrefCount = new Map()
  const links = []
  let internal = 0
  let external = 0
  let dofollow = 0
  let nofollow = 0

  document.querySelectorAll('a[href]').forEach((el) => {
    const hrefRaw = (el.getAttribute('href') || '').trim()
    if (!hrefRaw || hrefRaw.startsWith('#') || hrefRaw.toLowerCase().startsWith('javascript:')) return
    const href = absUrl(hrefRaw, pageUrl)
    if (!href) return
    if (href.startsWith('mailto:') || href.startsWith('tel:')) return

    const rel = parseRel(el.getAttribute('rel'))
    const isDofollow = !rel.includes('nofollow')
    const type = sameHost(href, pageUrl) ? 'internal' : 'external'
    const prev = seenHrefCount.get(href) || 0
    const isDuplicate = prev > 0
    seenHrefCount.set(href, prev + 1)

    if (type === 'internal') internal += 1
    else external += 1
    if (isDofollow) dofollow += 1
    else nofollow += 1

    if (links.length < LINKS_MAX) {
      links.push({
        href,
        anchor: collapseWs(el.textContent),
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

  const headings = []
  const headingsSummary = { h1: 0, h2: 0, h3: 0, h4: 0, h5: 0, h6: 0 }
  document.querySelectorAll('h1, h2, h3, h4, h5, h6').forEach((el) => {
    const level = Number.parseInt(el.tagName.slice(1), 10)
    if (level < 1 || level > 6) return
    headingsSummary[`h${level}`] += 1
    if (headings.length < HEADINGS_MAX) {
      headings.push({ level, text: collapseWs(el.textContent) })
    }
  })

  const clone = document.body ? document.body.cloneNode(true) : null
  if (clone) {
    clone.querySelectorAll('script, style, noscript').forEach(n => n.remove())
  }
  const bodyText = collapseWs(clone?.textContent || document.body?.innerText || '')
  const textExcerpt = bodyText ? bodyText.slice(0, EXCERPT_MAX) : null

  let path = '/'
  try {
    path = location.pathname + location.search + location.hash || '/'
  }
  catch {
    path = '/'
  }

  return {
    url: pageUrl,
    path,
    host: location.hostname,
    title,
    metaDescription,
    h1,
    canonical,
    metaRobots,
    hreflang,
    imagesSummary: {
      total: withAlt + withoutAlt,
      withAlt,
      withoutAlt,
    },
    images,
    linksSummary: {
      total: totalLinks,
      internal,
      external,
      dofollow,
      nofollow,
      duplicate,
    },
    links,
    headingsSummary,
    headings,
    textExcerpt,
    scannedAt: new Date().toISOString(),
  }
}
