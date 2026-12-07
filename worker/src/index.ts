import { Worker } from 'bullmq'
import { Redis } from 'ioredis'
import { env } from './config/env.js'
import { processGaPerformanceSync } from './processors/ga-performance.processor.js'
import { processGscPerformanceSync } from './processors/gsc-performance.processor.js'
import { processLinkCheck } from './processors/link-check.processor.js'
import { processIndexCheckItem } from './processors/index-check.processor.js'
import { processLinkDiscover } from './processors/link-discover.processor.js'
import { processLinkSerpIndexCheck } from './processors/link-serp-index.processor.js'
import { processSitePageAudit } from './processors/site-page-audit.processor.js'
import { processSitePageReferenceSync } from './processors/site-page-reference-sync.processor.js'
import { processSitemapImport } from './processors/sitemap-import.processor.js'
import { processTextImportUrl } from './processors/text-import-url.processor.js'
import { startScheduler } from './scheduler.js'
import { DirectFetchTransport } from './transport/direct.fetch.js'

const LINK_CHECK_QUEUE = 'link-checks'
const LINK_SERP_INDEX_QUEUE = 'link-serp-index-checks'
const GSC_PERFORMANCE_QUEUE = 'gsc-performance-sync'
const GA_PERFORMANCE_QUEUE = 'ga-performance-sync'
const LINK_DISCOVER_QUEUE = 'link-discovers'
const INDEX_CHECK_QUEUE = 'index-checks'
const SITEMAP_IMPORT_QUEUE = 'sitemap-import'
const SITE_PAGE_AUDIT_QUEUE = 'site-page-audit'
const SITE_PAGE_REFERENCE_SYNC_QUEUE = 'site-page-reference-sync'
const TEXT_IMPORT_URL_QUEUE = 'text-import-url'
const transport = new DirectFetchTransport()

const connection = new Redis(env.REDIS_URL, { maxRetriesPerRequest: null })

const linkWorker = new Worker(
  LINK_CHECK_QUEUE,
  async (job) => {
    const linkId = (job.data as { linkId: string }).linkId
    await processLinkCheck(linkId, transport)
  },
  {
    connection,
    concurrency: env.LINK_CHECK_CONCURRENCY,
  },
)

const linkSerpIndexWorker = new Worker(
  LINK_SERP_INDEX_QUEUE,
  async (job) => {
    const linkId = (job.data as { linkId: string }).linkId
    await processLinkSerpIndexCheck(linkId, transport)
  },
  {
    connection,
    concurrency: env.INDEX_CHECK_CONCURRENCY,
  },
)

const gscPerfWorker = new Worker(
  GSC_PERFORMANCE_QUEUE,
  async (job) => {
    const data = job.data as { projectId: string; period?: '7d' | '28d' | '3m' | '12m' }
    await processGscPerformanceSync(data.projectId, data.period ?? '28d')
  },
  {
    connection,
    concurrency: 1,
  },
)

const gaPerfWorker = new Worker(
  GA_PERFORMANCE_QUEUE,
  async (job) => {
    const data = job.data as { projectId: string; period?: '7d' | '28d' | '3m' | '12m' | string }
    await processGaPerformanceSync(data.projectId, data.period ?? '28d')
  },
  {
    connection,
    concurrency: 1,
  },
)

const discoverWorker = new Worker(
  LINK_DISCOVER_QUEUE,
  async (job) => {
    const itemId = (job.data as { itemId: string }).itemId
    await processLinkDiscover(itemId, transport)
  },
  {
    connection,
    concurrency: env.LINK_CHECK_CONCURRENCY,
  },
)

const indexCheckWorker = new Worker(
  INDEX_CHECK_QUEUE,
  async (job) => {
    const itemId = (job.data as { itemId: string }).itemId
    await processIndexCheckItem(itemId, transport)
  },
  {
    connection,
    concurrency: env.INDEX_CHECK_CONCURRENCY,
  },
)

const sitemapImportWorker = new Worker(
  SITEMAP_IMPORT_QUEUE,
  async (job) => {
    const jobId = (job.data as { jobId: string }).jobId
    await processSitemapImport(jobId, transport)
  },
  {
    connection,
    concurrency: 1,
  },
)

const sitePageAuditWorker = new Worker(
  SITE_PAGE_AUDIT_QUEUE,
  async (job) => {
    const sitePageId = (job.data as { sitePageId: string }).sitePageId
    await processSitePageAudit(sitePageId, transport)
  },
  {
    connection,
    concurrency: env.LINK_CHECK_CONCURRENCY,
  },
)

const sitePageReferenceSyncWorker = new Worker(
  SITE_PAGE_REFERENCE_SYNC_QUEUE,
  async (job) => {
    const sitePageId = (job.data as { sitePageId: string }).sitePageId
    await processSitePageReferenceSync(sitePageId)
  },
  {
    connection,
    concurrency: env.LINK_CHECK_CONCURRENCY,
  },
)

const textImportUrlWorker = new Worker(
  TEXT_IMPORT_URL_QUEUE,
  async (job) => {
    const data = job.data as {
      documentId: string
      url: string
      seedBody: boolean
      sourceId: string
    }
    await processTextImportUrl(data, transport)
  },
  {
    connection,
    concurrency: env.LINK_CHECK_CONCURRENCY,
  },
)

linkWorker.on('failed', (job, err) => {
  console.error(`Link check ${job?.id} failed`, err.message)
})

linkSerpIndexWorker.on('failed', (job, err) => {
  console.error(`Link SERP index ${job?.id} failed`, err.message)
})

gscPerfWorker.on('failed', (job, err) => {
  console.error(`GSC perf ${job?.id} failed`, err.message)
})

gaPerfWorker.on('failed', (job, err) => {
  console.error(`GA perf ${job?.id} failed`, err.message)
})

discoverWorker.on('failed', (job, err) => {
  console.error(`Link discover ${job?.id} failed`, err.message)
})

indexCheckWorker.on('failed', (job, err) => {
  console.error(`Index check ${job?.id} failed`, err.message)
})

sitemapImportWorker.on('failed', (job, err) => {
  console.error(`Sitemap import ${job?.id} failed`, err.message)
})

sitePageAuditWorker.on('failed', (job, err) => {
  console.error(`Site page audit ${job?.id} failed`, err.message)
})

sitePageReferenceSyncWorker.on('failed', (job, err) => {
  console.error(`Site page reference sync ${job?.id} failed`, err.message)
})

textImportUrlWorker.on('failed', (job, err) => {
  console.error(`Text import URL ${job?.id} failed`, err.message)
})

const stopScheduler = startScheduler(connection)

console.log(
  `Worker started (link concurrency=${env.LINK_CHECK_CONCURRENCY}, domainMax=${env.LINK_CHECK_DOMAIN_MAX}, indexCheck=${env.INDEX_CHECK_PROVIDER})`,
)

async function shutdown() {
  stopScheduler()
  await linkWorker.close()
  await linkSerpIndexWorker.close()
  await gscPerfWorker.close()
  await gaPerfWorker.close()
  await discoverWorker.close()
  await indexCheckWorker.close()
  await sitemapImportWorker.close()
  await sitePageAuditWorker.close()
  await sitePageReferenceSyncWorker.close()
  await textImportUrlWorker.close()
  await connection.quit()
  process.exit(0)
}

process.on('SIGINT', () => {
  void shutdown()
})
process.on('SIGTERM', () => {
  void shutdown()
})
