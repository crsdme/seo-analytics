import * as cheerio from 'cheerio'
import { eq } from 'drizzle-orm'
import { db, textDocuments } from '../db/client.js'
import type { FetchTransport } from '../transport/types.js'

type SourceRow = {
  id: string
  kind: 'url' | 'paste'
  label: string
  url?: string | null
  text: string
  createdAt?: string
}

function htmlToPlain(html: string): string {
  const $ = cheerio.load(html)
  $('script,style,noscript,svg,iframe').remove()
  const text = $('body').text() || $.root().text()
  return text.replace(/\s+/g, ' ').trim().slice(0, 100_000)
}

export async function processTextImportUrl(
  data: { documentId: string; url: string; seedBody: boolean; sourceId: string },
  transport: FetchTransport,
): Promise<void> {
  const rows = await db.select().from(textDocuments).where(eq(textDocuments.id, data.documentId)).limit(1)
  const doc = rows[0]
  if (!doc) return

  const result = await transport.fetch(data.url, {
    timeoutMs: 20_000,
    userAgent: 'seo.app-text-import/1.0',
    maxRedirects: 5,
  })

  let plain = ''
  if (result.ok && result.body) {
    plain = /<html[\s>]/i.test(result.body) ? htmlToPlain(result.body) : result.body.slice(0, 100_000)
  }

  const sources = Array.isArray(doc.sources) ? [...(doc.sources as SourceRow[])] : []
  const idx = sources.findIndex(s => s.id === data.sourceId)
  const next: SourceRow = {
    id: data.sourceId,
    kind: 'url',
    label: data.url,
    url: data.url,
    text: plain || (result.errorMessage ? `[fetch error] ${result.errorMessage}` : ''),
    createdAt: new Date().toISOString(),
  }
  if (idx >= 0) sources[idx] = next
  else sources.push(next)

  const patch: { sources: SourceRow[]; updatedAt: Date; bodyMarkdown?: string } = {
    sources,
    updatedAt: new Date(),
  }
  if (data.seedBody && !(doc.bodyMarkdown ?? '').trim() && plain) {
    patch.bodyMarkdown = plain
  }

  await db.update(textDocuments).set(patch).where(eq(textDocuments.id, data.documentId))
}
