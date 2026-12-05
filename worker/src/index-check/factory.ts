import { env } from '../config/env.js'
import type { FetchTransport } from '../transport/types.js'
import { SerpHtmlGoogleProvider } from './serp-html.provider.js'
import type { IndexCheckProvider } from './types.js'

/** Resolve provider by env. Add API providers here later without changing callers. */
export function createIndexCheckProvider(transport: FetchTransport): IndexCheckProvider {
  const name = (env.INDEX_CHECK_PROVIDER || 'serp-html').toLowerCase()

  const opts = {
    timeoutMs: env.FETCH_TIMEOUT_MS,
    userAgent: env.INDEX_CHECK_USER_AGENT || env.FETCH_USER_AGENT,
  }

  switch (name) {
    case 'serp-html':
      return new SerpHtmlGoogleProvider(transport, opts)
    // case 'serp-api':
    //   return new SerpApiProvider(...)
    default:
      console.warn(`Unknown INDEX_CHECK_PROVIDER="${name}", falling back to serp-html`)
      return new SerpHtmlGoogleProvider(transport, opts)
  }
}
