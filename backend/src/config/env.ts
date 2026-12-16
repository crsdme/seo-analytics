import dotenv from 'dotenv'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { z } from 'zod'

const here = path.dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: path.resolve(here, '../../../.env') })
dotenv.config()

function buildPostgresUrl(): string {
  const url = new URL('postgresql://localhost')
  url.hostname = process.env.POSTGRES_HOST ?? 'localhost'
  url.port = process.env.POSTGRES_PORT ?? '5432'
  url.username = process.env.POSTGRES_USER ?? 'seo'
  url.password = process.env.POSTGRES_PASSWORD ?? 'seo'
  url.pathname = `/${process.env.POSTGRES_DB ?? 'seo'}`
  return url.toString()
}

function buildRedisUrl(): string {
  const url = new URL('redis://localhost')
  url.hostname = process.env.REDIS_HOST ?? 'localhost'
  url.port = process.env.REDIS_PORT ?? '6379'
  const password = process.env.REDIS_PASSWORD ?? ''
  if (password) url.password = password
  return url.toString()
}

function isParsableUrl(value: string): boolean {
  try {
    return Boolean(new URL(value))
  } catch {
    return false
  }
}

/** Prefer discrete POSTGRES_* when POSTGRES_HOST is set (Docker). */
function databaseUrl(): string {
  const explicit = process.env.DATABASE_URL?.trim()
  if (process.env.POSTGRES_HOST || !explicit || !isParsableUrl(explicit)) {
    return buildPostgresUrl()
  }
  return explicit
}

function redisUrl(): string {
  const explicit = process.env.REDIS_URL?.trim()
  if (process.env.REDIS_HOST || !explicit || !isParsableUrl(explicit)) {
    return buildRedisUrl()
  }
  return explicit
}

const apiUrl = process.env.API_URL ?? 'http://localhost:3001'
const appUrl =
  process.env.APP_URL ??
  process.env.FRONTEND_URL ??
  process.env.CORS_ORIGIN ??
  'http://localhost:5173'

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().min(1),
  API_PORT: z.coerce.number().int().default(3001),
  API_URL: z.string().min(1),
  APP_URL: z.string().min(1),
  CORS_ORIGIN: z.string().min(1),
  FRONTEND_URL: z.string().min(1),
  JWT_ACCESS_SECRET: z.string().min(16),
  JWT_REFRESH_SECRET: z.string().min(16),
  JWT_ACCESS_EXPIRES: z.string().default('15m'),
  JWT_REFRESH_EXPIRES: z.string().default('7d'),
  COOKIE_SECURE: z.boolean(),
  GOOGLE_CLIENT_ID: z.string().optional().default(''),
  GOOGLE_CLIENT_SECRET: z.string().optional().default(''),
  GOOGLE_REDIRECT_URI: z.string().min(1),
  GOOGLE_API_KEY: z.string().optional().default(''),
  GOOGLE_CLOUD_PROJECT_NUMBER: z.string().optional().default(''),
  TOKEN_ENCRYPTION_KEY: z.string().min(16),
  INDEX_CHECK_PROVIDER: z.string().default('serp-html'),
})

export const env = envSchema.parse({
  DATABASE_URL: databaseUrl(),
  REDIS_URL: redisUrl(),
  API_PORT: process.env.API_PORT,
  API_URL: apiUrl,
  APP_URL: appUrl,
  CORS_ORIGIN: process.env.CORS_ORIGIN ?? appUrl,
  FRONTEND_URL: process.env.FRONTEND_URL ?? appUrl,
  JWT_ACCESS_SECRET: process.env.JWT_ACCESS_SECRET ?? 'dev-access-secret-change-me-32',
  JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET ?? 'dev-refresh-secret-change-me-32',
  JWT_ACCESS_EXPIRES: process.env.JWT_ACCESS_EXPIRES,
  JWT_REFRESH_EXPIRES: process.env.JWT_REFRESH_EXPIRES,
  COOKIE_SECURE:
    process.env.COOKIE_SECURE !== undefined
      ? process.env.COOKIE_SECURE === 'true'
      : apiUrl.startsWith('https://'),
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
  GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
  GOOGLE_REDIRECT_URI:
    process.env.GOOGLE_REDIRECT_URI ?? `${apiUrl.replace(/\/$/, '')}/api/integrations/google/callback`,
  GOOGLE_API_KEY: process.env.GOOGLE_API_KEY,
  GOOGLE_CLOUD_PROJECT_NUMBER: process.env.GOOGLE_CLOUD_PROJECT_NUMBER,
  TOKEN_ENCRYPTION_KEY:
    process.env.TOKEN_ENCRYPTION_KEY ??
    process.env.JWT_ACCESS_SECRET ??
    'dev-token-encryption-key-32b',
  INDEX_CHECK_PROVIDER: process.env.INDEX_CHECK_PROVIDER,
})
