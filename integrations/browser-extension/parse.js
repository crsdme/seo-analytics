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

  // --- Structured data (JSON-LD, Microdata, RDFa) ---
  const SCHEMA_ITEMS_MAX = 100
  const RAW_HTML_MAX = 8000
  const schemaItems = []
  const rawJsonLdBlocks = []

  function normalizeTypeName(raw) {
    if (!raw) return 'Unknown'
    const s = String(raw).trim()
    if (!s) return 'Unknown'
    const last = s.replace(/\/+$/, '').split(/[\/#]/).pop()
    return last || s
  }

  function extractTypes(val) {
    if (!val) return []
    const arr = Array.isArray(val) ? val : [val]
    return arr.map(normalizeTypeName).filter(Boolean)
  }

  function pushSchemaItem(item) {
    if (schemaItems.length >= SCHEMA_ITEMS_MAX) return
    schemaItems.push({ id: `s-${schemaItems.length}`, ...item })
  }

  // 1. JSON-LD
  document.querySelectorAll('script[type="application/ld+json" i]').forEach((el, idx) => {
    const raw = (el.textContent || '').trim()
    if (!raw) return
    rawJsonLdBlocks.push(raw)
    try {
      const parsed = JSON.parse(raw)
      const roots = Array.isArray(parsed) ? parsed : [parsed]
      roots.forEach((root) => {
        if (!root || typeof root !== 'object') return
        if (Array.isArray(root['@graph'])) {
          const ctx = root['@context'] || 'https://schema.org'
          root['@graph'].forEach((node) => {
            if (!node || typeof node !== 'object') return
            const withCtx = node['@context'] ? node : { '@context': ctx, ...node }
            pushSchemaItem({
              format: 'json-ld',
              types: extractTypes(node['@type']),
              data: withCtx,
              raw: JSON.stringify(withCtx, null, 2),
              sourceIndex: idx,
            })
          })
        }
        else {
          pushSchemaItem({
            format: 'json-ld',
            types: extractTypes(root['@type']),
            data: root,
            raw: JSON.stringify(root, null, 2),
            sourceIndex: idx,
          })
        }
      })
    }
    catch (err) {
      pushSchemaItem({
        format: 'json-ld',
        types: ['Invalid JSON-LD'],
        data: null,
        raw,
        parseError: err instanceof Error ? err.message : String(err),
        sourceIndex: idx,
      })
    }
  })

  // 2. Microdata
  function microdataValue(el) {
    const tag = el.tagName.toLowerCase()
    if (tag === 'meta') return el.getAttribute('content') || ''
    if (tag === 'audio' || tag === 'embed' || tag === 'iframe' || tag === 'img' || tag === 'source' || tag === 'track' || tag === 'video') {
      const src = el.getAttribute('src')
      return src ? (absUrl(src, pageUrl) || src) : ''
    }
    if (tag === 'a' || tag === 'area' || tag === 'link') {
      const href = el.getAttribute('href')
      return href ? (absUrl(href, pageUrl) || href) : ''
    }
    if (tag === 'object') return el.getAttribute('data') || ''
    if (tag === 'data' || tag === 'meter') return el.getAttribute('value') || collapseWs(el.textContent)
    if (tag === 'time') return el.getAttribute('datetime') || collapseWs(el.textContent)
    return collapseWs(el.textContent)
  }

  function parseMicrodataNode(rootEl, depth = 0) {
    if (depth > 8) return {}
    const obj = { '@context': 'https://schema.org' }
    const itemtype = (rootEl.getAttribute('itemtype') || '').trim()
    if (itemtype) {
      const types = itemtype.split(/\s+/).map(normalizeTypeName).filter(Boolean)
      obj['@type'] = types.length === 1 ? types[0] : types
    }
    const itemid = (rootEl.getAttribute('itemid') || '').trim()
    if (itemid) obj['@id'] = itemid

    function walk(node) {
      for (const child of node.children) {
        const propAttr = (child.getAttribute('itemprop') || '').trim()
        const isScope = child.hasAttribute('itemscope')
        if (propAttr) {
          const val = isScope ? parseMicrodataNode(child, depth + 1) : microdataValue(child)
          propAttr.split(/\s+/).filter(Boolean).forEach((prop) => {
            if (val === '' || val == null) return
            if (obj[prop] === undefined) obj[prop] = val
            else if (Array.isArray(obj[prop])) obj[prop].push(val)
            else obj[prop] = [obj[prop], val]
          })
          if (!isScope) walk(child)
        }
        else if (!isScope) {
          walk(child)
        }
      }
    }
    walk(rootEl)
    return obj
  }

  document.querySelectorAll('[itemscope]:not([itemprop])').forEach((el, idx) => {
    const data = parseMicrodataNode(el)
    const types = extractTypes(data['@type'])
    const html = (el.outerHTML || '').slice(0, RAW_HTML_MAX)
    pushSchemaItem({
      format: 'microdata',
      types: types.length ? types : ['Thing'],
      data,
      raw: html,
      sourceIndex: idx,
    })
  })

  // 3. RDFa
  function rdfaValue(el) {
    if (el.hasAttribute('content')) return el.getAttribute('content') || ''
    if (el.hasAttribute('datetime')) return el.getAttribute('datetime') || ''
    if (el.hasAttribute('resource')) return el.getAttribute('resource') || ''
    const href = el.getAttribute('href')
    if (href) return absUrl(href, pageUrl) || href
    const src = el.getAttribute('src')
    if (src) return absUrl(src, pageUrl) || src
    return collapseWs(el.textContent)
  }

  function parseRdfaNode(rootEl, depth = 0) {
    if (depth > 8) return {}
    const obj = { '@context': 'https://schema.org' }
    const typeofAttr = (rootEl.getAttribute('typeof') || '').trim()
    if (typeofAttr) {
      const types = typeofAttr.split(/\s+/).map(t => normalizeTypeName(t.replace(/^schema:/i, ''))).filter(Boolean)
      obj['@type'] = types.length === 1 ? types[0] : types
    }
    const about = (rootEl.getAttribute('about') || rootEl.getAttribute('resource') || '').trim()
    if (about) obj['@id'] = about

    function walk(node) {
      for (const child of node.children) {
        const propAttr = (child.getAttribute('property') || '').trim()
        const hasTypeof = child.hasAttribute('typeof')
        if (propAttr) {
          const val = hasTypeof ? parseRdfaNode(child, depth + 1) : rdfaValue(child)
          propAttr.split(/\s+/).filter(Boolean).forEach((rawProp) => {
            const prop = rawProp.replace(/^schema:/i, '')
            if (val === '' || val == null) return
            if (obj[prop] === undefined) obj[prop] = val
            else if (Array.isArray(obj[prop])) obj[prop].push(val)
            else obj[prop] = [obj[prop], val]
          })
          if (!hasTypeof) walk(child)
        }
        else if (!hasTypeof) {
          walk(child)
        }
      }
    }
    walk(rootEl)
    return obj
  }

  document.querySelectorAll('[typeof]:not([property])').forEach((el, idx) => {
    const vocab = (el.getAttribute('vocab') || el.closest('[vocab]')?.getAttribute('vocab') || '').toLowerCase()
    const typeofAttr = (el.getAttribute('typeof') || '').trim()
    if (!typeofAttr) return
    // Ignore non-schema.org RDFa if another vocab is explicitly declared without schema: prefix
    if (vocab && !vocab.includes('schema.org') && !typeofAttr.toLowerCase().includes('schema:')) return
    const data = parseRdfaNode(el)
    const types = extractTypes(data['@type'])
    const html = (el.outerHTML || '').slice(0, RAW_HTML_MAX)
    pushSchemaItem({
      format: 'rdfa',
      types: types.length ? types : ['Thing'],
      data,
      raw: html,
      sourceIndex: idx,
    })
  })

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
    schema: {
      items: schemaItems,
      rawJsonLdBlocks,
    },
    scannedAt: new Date().toISOString(),
  }
}
