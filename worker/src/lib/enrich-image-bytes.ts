import type { SitePageImage } from '@seo/shared'
import { env } from '../config/env.js'
import type { FetchTransport } from '../transport/types.js'

const IMAGE_BYTES_MAX = 80
const IMAGE_BYTES_CONCURRENCY = 6
const IMAGE_BYTES_TIMEOUT_MS = 8000

function parseContentLength(headers: Record<string, string>): number | null {
  const raw = headers['content-length']
  if (!raw) return null
  const n = Number.parseInt(raw, 10)
  return Number.isFinite(n) && n >= 0 ? n : null
}

async function fetchImageBytes(
  src: string,
  transport: FetchTransport,
): Promise<number | null> {
  const head = await transport.fetch(src, {
    method: 'HEAD',
    timeoutMs: IMAGE_BYTES_TIMEOUT_MS,
    userAgent: env.FETCH_USER_AGENT,
    maxRedirects: 5,
  })
  if (head.ok) {
    const fromHead = parseContentLength(head.headers)
    if (fromHead != null) return fromHead
  }

  // Some CDNs reject HEAD — Range GET for total size via Content-Range
  const ranged = await transport.fetch(src, {
    method: 'GET',
    timeoutMs: IMAGE_BYTES_TIMEOUT_MS,
    userAgent: env.FETCH_USER_AGENT,
    maxRedirects: 5,
    discardBody: true,
    headers: { Range: 'bytes=0-0' },
  })
  const contentRange = ranged.headers['content-range']
  if (contentRange) {
    const match = /\/(\d+)\s*$/.exec(contentRange)
    if (match) {
      const n = Number.parseInt(match[1]!, 10)
      if (Number.isFinite(n) && n >= 0) return n
    }
  }
  return parseContentLength(ranged.headers)
}

export async function enrichImageBytes(
  images: SitePageImage[],
  transport: FetchTransport,
): Promise<SitePageImage[]> {
  const targets = images.slice(0, IMAGE_BYTES_MAX)
  const rest = images.slice(IMAGE_BYTES_MAX)
  const enriched: SitePageImage[] = new Array(targets.length)
  let cursor = 0

  async function worker() {
    for (;;) {
      const index = cursor
      cursor += 1
      if (index >= targets.length) return
      const image = targets[index]!
      try {
        const bytes = await fetchImageBytes(image.src, transport)
        enriched[index] = { ...image, bytes }
      }
      catch {
        enriched[index] = image
      }
    }
  }

  const workers = Array.from(
    { length: Math.min(IMAGE_BYTES_CONCURRENCY, Math.max(targets.length, 1)) },
    () => worker(),
  )
  await Promise.all(workers)
  return [...enriched, ...rest]
}
