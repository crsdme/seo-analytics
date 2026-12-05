import dotenv from 'dotenv'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { z } from 'zod'

const here = path.dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: path.resolve(here, '../../../.env') })
dotenv.config()


const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().min(1).default('redis://localhost:6379'),
  API_PORT: z.coerce.number().int().default(3001),
  API_URL: z.string().default('http://localhost:3001'),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  JWT_ACCESS_SECRET: z.string().min(16),
  JWT_REFRESH_SECRET: z.string().min(16),
  JWT_ACCESS_EXPIRES: z.string().default('15m'),
  JWT_REFRESH_EXPIRES: z.string().default('7d'),
  COOKIE_SECURE: z
    .string()
    .optional()
    .transform(v => v === 'true'),
  GOOGLE_CLIENT_ID: z.string().optional().default(''),
  GOOGLE_CLIENT_SECRET: z.string().optional().default(''),
  GOOGLE_REDIRECT_URI: z.string().default('http://localhost:3001/api/integrations/google/callback'),
  /** Browser API key for Google Picker (restrict by HTTP referrer in Cloud Console). */
  GOOGLE_API_KEY: z.string().optional().default(''),
  /** Optional Cloud project number for Picker setAppId. */
  GOOGLE_CLOUD_PROJECT_NUMBER: z.string().optional().default(''),
  TOKEN_ENCRYPTION_KEY: z.string().min(16).default('dev-token-encryption-key-32b'),
  FRONTEND_URL: z.string().default('http://localhost:5173'),
  INDEX_CHECK_PROVIDER: z.string().default('serp-html'),
})

export const env = envSchema.parse({
  DATABASE_URL: process.env.DATABASE_URL,
  REDIS_URL: process.env.REDIS_URL,
  API_PORT: process.env.API_PORT,
  API_URL: process.env.API_URL,
  CORS_ORIGIN: process.env.CORS_ORIGIN,
  JWT_ACCESS_SECRET: process.env.JWT_ACCESS_SECRET ?? 'dev-access-secret-change-me-32',
  JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET ?? 'dev-refresh-secret-change-me-32',
  JWT_ACCESS_EXPIRES: process.env.JWT_ACCESS_EXPIRES,
  JWT_REFRESH_EXPIRES: process.env.JWT_REFRESH_EXPIRES,
  COOKIE_SECURE: process.env.COOKIE_SECURE,
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
  GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
  GOOGLE_REDIRECT_URI: process.env.GOOGLE_REDIRECT_URI,
  GOOGLE_API_KEY: process.env.GOOGLE_API_KEY,
  GOOGLE_CLOUD_PROJECT_NUMBER: process.env.GOOGLE_CLOUD_PROJECT_NUMBER,
  TOKEN_ENCRYPTION_KEY: process.env.TOKEN_ENCRYPTION_KEY ?? process.env.JWT_ACCESS_SECRET,
  FRONTEND_URL: process.env.FRONTEND_URL ?? process.env.CORS_ORIGIN,
  INDEX_CHECK_PROVIDER: process.env.INDEX_CHECK_PROVIDER,
})
