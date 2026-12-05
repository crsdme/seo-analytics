/** Normalize owned-site URL and extract path for uniqueness within a project. */
export function normalizeSitePageUrl(raw: string): { url: string; path: string } | null {
  try {
    const parsed = new URL(raw.trim())
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null
    parsed.hash = ''
    // drop default ports
    if (
      (parsed.protocol === 'http:' && parsed.port === '80')
      || (parsed.protocol === 'https:' && parsed.port === '443')
    ) {
      parsed.port = ''
    }
    let path = parsed.pathname || '/'
    if (path.length > 1 && path.endsWith('/')) path = path.slice(0, -1)
    parsed.pathname = path
    parsed.search = parsed.search // keep query — path uniqueness ignores query for inventory
    // uniqueness key uses pathname only (query stripped from path key)
    const pathKey = path + (parsed.search || '')
    return { url: parsed.href, path: pathKey || '/' }
  }
  catch {
    return null
  }
}

/**
 * URL variants for joining GSC pageUrl / Link targetUrl to a SitePage.
 * Covers http/https, www, trailing slash.
 */
export function cockpitUrlVariants(raw: string): string[] {
  const normalized = normalizeSitePageUrl(raw)
  const seeds = new Set<string>([raw.trim()])
  if (normalized) seeds.add(normalized.url)

  const out = new Set<string>()
  for (const seed of seeds) {
    try {
      const base = new URL(seed)
      const hostBare = base.hostname.toLowerCase().replace(/^www\./, '')
      const hosts = [hostBare, `www.${hostBare}`]
      let pathname = base.pathname || '/'
      if (pathname.length > 1 && pathname.endsWith('/')) pathname = pathname.slice(0, -1)
      const pathWithSlash = pathname === '/' ? '/' : `${pathname}/`
      const search = base.search || ''

      for (const protocol of ['https:', 'http:'] as const) {
        for (const host of hosts) {
          for (const path of [pathname, pathWithSlash]) {
            const u = new URL(`${protocol}//${host}`)
            u.pathname = path
            u.search = search
            out.add(u.href)
          }
        }
      }
    }
    catch {
      out.add(seed)
    }
  }
  return [...out]
}

/** Path variants for joining GA4 pagePath to a SitePage.path. */
export function cockpitPathVariants(pathOrUrl: string): string[] {
  let path = pathOrUrl.trim()
  try {
    if (/^https?:\/\//i.test(path)) {
      const u = new URL(path)
      path = u.pathname + (u.search || '')
    }
  }
  catch {
    /* keep as-is */
  }

  if (!path.startsWith('/')) path = `/${path}`
  let noSlash = path
  if (noSlash.length > 1 && noSlash.endsWith('/')) noSlash = noSlash.slice(0, -1)
  const withSlash = noSlash === '/' ? '/' : `${noSlash}/`

  return [...new Set([path, noSlash, withSlash])]
}

export function defaultSitemapUrl(domain: string): string {
  const host = domain.replace(/^https?:\/\//, '').replace(/\/$/, '').toLowerCase()
  return `https://${host}/sitemap.xml`
}

export function hostnameMatchesDomain(pageUrl: string, domain: string): boolean {
  try {
    const host = new URL(pageUrl).hostname.toLowerCase().replace(/^www\./, '')
    const projectHost = domain.toLowerCase().replace(/^www\./, '').replace(/\/$/, '')
    return host === projectHost || host.endsWith(`.${projectHost}`)
  }
  catch {
    return false
  }
}
