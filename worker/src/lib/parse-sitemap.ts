import * as cheerio from 'cheerio'

const LOC_RE = /<loc[^>]*>\s*([^<\s]+)\s*<\/loc>/gi

export type ParsedSitemap = {
  urls: string[]
  nestedSitemaps: string[]
}

/** Best-effort sitemap / sitemap-index parse (XML via regex + cheerio fallback). */
export function parseSitemapXml(body: string): ParsedSitemap {
  const urls: string[] = []
  const nestedSitemaps: string[] = []

  const lower = body.toLowerCase()
  const isIndex = lower.includes('<sitemapindex')

  if (isIndex) {
    const $ = cheerio.load(body, { xmlMode: true })
    $('sitemap > loc, sitemapindex > sitemap > loc').each((_, el) => {
      const loc = $(el).text().trim()
      if (loc) nestedSitemaps.push(loc)
    })
    if (nestedSitemaps.length === 0) {
      let match: RegExpExecArray | null
      const re = new RegExp(LOC_RE)
      while ((match = re.exec(body)) !== null) {
        nestedSitemaps.push(match[1]!.trim())
      }
    }
    return { urls, nestedSitemaps }
  }

  const $ = cheerio.load(body, { xmlMode: true })
  $('url > loc, urlset > url > loc').each((_, el) => {
    const loc = $(el).text().trim()
    if (loc) urls.push(loc)
  })

  if (urls.length === 0) {
    let match: RegExpExecArray | null
    const re = new RegExp(LOC_RE)
    while ((match = re.exec(body)) !== null) {
      urls.push(match[1]!.trim())
    }
  }

  return { urls, nestedSitemaps }
}
