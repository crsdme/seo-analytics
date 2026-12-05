import type { FetchOpts, FetchResult, FetchTransport, RedirectHop } from './types.js'

function headerMap(headers: Headers): Record<string, string> {
  const out: Record<string, string> = {}
  headers.forEach((value, key) => {
    out[key.toLowerCase()] = value
  })
  return out
}

export class DirectFetchTransport implements FetchTransport {
  async fetch(url: string, opts: FetchOpts): Promise<FetchResult> {
    const maxRedirects = opts.maxRedirects ?? 10
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), opts.timeoutMs)
    const redirectChain: RedirectHop[] = []
    let current = url

    try {
      for (let i = 0; i <= maxRedirects; i++) {
        const method = opts.method ?? 'GET'
        const res = await fetch(current, {
          method,
          redirect: 'manual',
          signal: controller.signal,
          headers: {
            Accept: method === 'HEAD'
              ? '*/*'
              : 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            ...opts.headers,
            'User-Agent': opts.userAgent,
          },
        })

        const status = res.status
        const location = res.headers.get('location')
        const isRedirect = status >= 300 && status < 400 && location

        if (isRedirect) {
          redirectChain.push({ url: current, status })
          try {
            current = new URL(location, current).toString()
          }
          catch {
            return {
              ok: false,
              status,
              url: current,
              body: '',
              headers: headerMap(res.headers),
              redirectChain,
              errorMessage: `Invalid redirect location: ${location}`,
            }
          }
          if (i === maxRedirects) {
            return {
              ok: false,
              status,
              url: current,
              body: '',
              headers: headerMap(res.headers),
              redirectChain,
              errorMessage: `Too many redirects (>${maxRedirects})`,
            }
          }
          continue
        }

        const discardBody = method === 'HEAD' || opts.discardBody === true
        if (discardBody) {
          await res.body?.cancel().catch(() => undefined)
        }
        const body = discardBody ? '' : await res.text()
        return {
          ok: res.ok || status === 206,
          status,
          url: current,
          body,
          headers: headerMap(res.headers),
          redirectChain,
        }
      }

      return {
        ok: false,
        status: 0,
        url: current,
        body: '',
        headers: {},
        redirectChain,
        errorMessage: 'Redirect loop',
      }
    }
    catch (err) {
      const message = err instanceof Error ? err.message : 'Fetch failed'
      return {
        ok: false,
        status: 0,
        url,
        body: '',
        headers: {},
        redirectChain,
        errorMessage: message,
      }
    }
    finally {
      clearTimeout(timer)
    }
  }
}
