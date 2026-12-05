export type FetchOpts = {
  timeoutMs: number
  userAgent: string
  maxRedirects?: number
  method?: 'GET' | 'HEAD'
  /** Skip reading response body (headers only). Implied for HEAD. */
  discardBody?: boolean
  /** Extra request headers (merged over defaults; User-Agent still from userAgent). */
  headers?: Record<string, string>
}

export type RedirectHop = {
  url: string
  status: number
}

export type FetchResult = {
  ok: boolean
  status: number
  url: string
  body: string
  headers: Record<string, string>
  redirectChain: RedirectHop[]
  errorMessage?: string
}

export interface FetchTransport {
  fetch(url: string, opts: FetchOpts): Promise<FetchResult>
}
