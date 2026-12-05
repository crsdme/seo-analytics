export type IndexCheckVerdict = 'found' | 'not_found' | 'error' | 'blocked'

export type IndexCheckResult = {
  verdict: IndexCheckVerdict
  httpStatus?: number | null
  errorMessage?: string | null
  rawSnippet?: string | null
  provider: string
}

export type IndexCheckContext = {
  signal?: AbortSignal
}

export interface IndexCheckProvider {
  readonly name: string
  check(url: string, ctx?: IndexCheckContext): Promise<IndexCheckResult>
}
