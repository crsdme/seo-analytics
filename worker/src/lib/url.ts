export function normalizeUrl(raw: string, base?: string): string | null {
  try {
    const url = base ? new URL(raw, base) : new URL(raw)
    url.hash = ''
    // drop trailing slash except root
    if (url.pathname.length > 1 && url.pathname.endsWith('/')) {
      url.pathname = url.pathname.slice(0, -1)
    }
    return url.href
  }
  catch {
    return null
  }
}

export function urlsMatch(a: string, b: string): boolean {
  const na = normalizeUrl(a)
  const nb = normalizeUrl(b)
  if (!na || !nb) return false
  return na === nb
}

export function hostnameOf(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase()
  }
  catch {
    return 'unknown'
  }
}
