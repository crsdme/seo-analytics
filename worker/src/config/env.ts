import dotenv from 'dotenv'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { z } from 'zod'

const here = path.dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: path.resolve(here, '../../../.env') })
dotenv.config()

function databaseUrl(): string {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL
  const user = process.env.POSTGRES_USER ?? 'seo'
  const password = process.env.POSTGRES_PASSWORD ?? 'seo'
  const db = process.env.POSTGRES_DB ?? 'seo'
  const host = process.env.POSTGRES_HOST ?? 'localhost'
  const port = process.env.POSTGRES_PORT ?? '5432'
  return `postgresql://${user}:${encodeURIComponent(password)}@${host}:${port}/${db}`
}

function redisUrl(): string {
  if (process.env.REDIS_URL) return process.env.REDIS_URL
  const password = process.env.REDIS_PASSWORD ?? ''
  const host = process.env.REDIS_HOST ?? 'localhost'
  const port = process.env.REDIS_PORT ?? '6379'
  return password
    ? `redis://:${encodeURIComponent(password)}@${host}:${port}`
    : `redis://${host}:${port}`
}

const apiUrl = process.env.API_URL ?? 'http://localhost:3001'

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().min(1),
  LINK_CHECK_CONCURRENCY: z.coerce.number().int().min(1).default(5),
  LINK_CHECK_DOMAIN_MAX: z.coerce.number().int().min(1).default(1),
  LINK_CHECK_DOMAIN_DURATION_MS: z.coerce.number().int().min(100).default(3000),
  FETCH_TIMEOUT_MS: z.coerce.number().int().default(15000),
  FETCH_USER_AGENT: z
    .string()
    .default('Mozilla/5.0 (compatible; SeoAppBot/0.1; +https://example.com/bot)'),
  SCHEDULER_INTERVAL_MS: z.coerce.number().int().default(60000),
  GOOGLE_CLIENT_ID: z.string().optional().default(''),
  GOOGLE_CLIENT_SECRET: z.string().optional().default(''),
  GOOGLE_REDIRECT_URI: z.string().min(1),
  TOKEN_ENCRYPTION_KEY: z.string().min(16),
  INDEX_CHECK_PROVIDER: z.string().default('serp-html'),
  INDEX_CHECK_DELAY_MS: z.coerce.number().int().min(0).default(4000),
  INDEX_CHECK_JITTER_MS: z.coerce.number().int().min(0).default(2000),
  INDEX_CHECK_AUTO_PAUSE_BLOCKED: z.coerce.number().int().min(1).default(3),
  INDEX_CHECK_USER_AGENT: z
    .string()
    .default(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    ),
  INDEX_CHECK_CONCURRENCY: z.coerce.number().int().min(1).default(1),
})

export const env = envSchema.parse({
  DATABASE_URL: databaseUrl(),
  REDIS_URL: redisUrl(),
  LINK_CHECK_CONCURRENCY: process.env.LINK_CHECK_CONCURRENCY,
  LINK_CHECK_DOMAIN_MAX: process.env.LINK_CHECK_DOMAIN_MAX,
  LINK_CHECK_DOMAIN_DURATION_MS: process.env.LINK_CHECK_DOMAIN_DURATION_MS,
  FETCH_TIMEOUT_MS: process.env.FETCH_TIMEOUT_MS,
  FETCH_USER_AGENT: process.env.FETCH_USER_AGENT,
  SCHEDULER_INTERVAL_MS: process.env.SCHEDULER_INTERVAL_MS,
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
  GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
  GOOGLE_REDIRECT_URI:
    process.env.GOOGLE_REDIRECT_URI ?? `${apiUrl.replace(/\/$/, '')}/api/integrations/google/callback`,
  TOKEN_ENCRYPTION_KEY:
    process.env.TOKEN_ENCRYPTION_KEY ??
    process.env.JWT_ACCESS_SECRET ??
    'dev-token-encryption-key-32b',
  INDEX_CHECK_PROVIDER: process.env.INDEX_CHECK_PROVIDER,
  INDEX_CHECK_DELAY_MS: process.env.INDEX_CHECK_DELAY_MS,
  INDEX_CHECK_JITTER_MS: process.env.INDEX_CHECK_JITTER_MS,
  INDEX_CHECK_AUTO_PAUSE_BLOCKED: process.env.INDEX_CHECK_AUTO_PAUSE_BLOCKED,
  INDEX_CHECK_USER_AGENT: process.env.INDEX_CHECK_USER_AGENT,
  INDEX_CHECK_CONCURRENCY: process.env.INDEX_CHECK_CONCURRENCY,
})
