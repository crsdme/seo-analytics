export function normalizeSitePageUrl(raw: string): { url: string; path: string } | null {
  try {
    const parsed = new URL(raw.trim())
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null
    parsed.hash = ''
    if (
      (parsed.protocol === 'http:' && parsed.port === '80')
      || (parsed.protocol === 'https:' && parsed.port === '443')
    ) {
      parsed.port = ''
    }
    let path = parsed.pathname || '/'
    if (path.length > 1 && path.endsWith('/')) path = path.slice(0, -1)
    parsed.pathname = path
    const pathKey = path + (parsed.search || '')
    return { url: parsed.href, path: pathKey || '/' }
  }
  catch {
    return null
  }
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
