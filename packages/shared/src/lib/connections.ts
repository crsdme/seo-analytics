/**
 * Single place for DB/Redis URLs — backend & worker use this.
 *
 * Rule (in order):
 * 1. Always build from POSTGRES_* / REDIS_* (host/user/password/db).
 * 2. Default host = localhost (local npm). Docker images set POSTGRES_HOST=postgres, REDIS_HOST=redis.
 * 3. DATABASE_URL / REDIS_URL are ignored unless CONNECTION_URLS=1 (rare override).
 *
 * Unusual host? Set POSTGRES_HOST / REDIS_HOST only — do not touch compose URL strings.
 */

export type ConnectionTargets = {
  databaseUrl: string
  redisUrl: string
  /** Safe for logs — no passwords */
  summary: {
    postgres: string
    redis: string
    source: 'parts' | 'url-override'
  }
}

function isLoopback(hostname: string): boolean {
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1'
}

type EnvMap = Record<string, string | undefined>

function buildPostgresUrl(env: EnvMap): string {
  const url = new URL('postgresql://localhost')
  url.hostname = env.POSTGRES_HOST?.trim() || 'localhost'
  url.port = env.POSTGRES_PORT?.trim() || '5432'
  url.username = env.POSTGRES_USER?.trim() || 'seo'
  url.password = env.POSTGRES_PASSWORD ?? 'seo'
  url.pathname = `/${env.POSTGRES_DB?.trim() || 'seo'}`
  return url.toString()
}

function buildRedisUrl(env: EnvMap): string {
  const url = new URL('redis://localhost')
  url.hostname = env.REDIS_HOST?.trim() || 'localhost'
  url.port = env.REDIS_PORT?.trim() || '6379'
  const password = env.REDIS_PASSWORD ?? ''
  if (password) url.password = password
  return url.toString()
}

function tryParse(value: string | undefined): URL | null {
  const raw = value?.trim()
  if (!raw) return null
  try {
    return new URL(raw)
  } catch {
    return null
  }
}

export function resolveConnections(env: EnvMap = process.env): ConnectionTargets {
  const allowUrlOverride = env.CONNECTION_URLS === '1'

  if (allowUrlOverride) {
    const db = tryParse(env.DATABASE_URL)
    const redis = tryParse(env.REDIS_URL)
    if (db && redis) {
      return {
        databaseUrl: db.toString(),
        redisUrl: redis.toString(),
        summary: {
          postgres: `${db.hostname}:${db.port || '5432'}${db.pathname}`,
          redis: `${redis.hostname}:${redis.port || '6379'}`,
          source: 'url-override',
        },
      }
    }
  }

  const databaseUrl = buildPostgresUrl(env)
  const redisUrl = buildRedisUrl(env)
  const pg = new URL(databaseUrl)
  const rd = new URL(redisUrl)

  // Warn loudly — classic Docker footgun
  if (env.NODE_ENV === 'production' && (isLoopback(pg.hostname) || isLoopback(rd.hostname))) {
    console.warn(
      '[env] POSTGRES_HOST/REDIS_HOST still loopback in production. ' +
        'Dockerfile should set POSTGRES_HOST=postgres REDIS_HOST=redis, ' +
        'or set them in compose. Do not put localhost DATABASE_URL in .env for containers.',
    )
  }

  // Ignore leftover DATABASE_URL in .env so it cannot fight POSTGRES_HOST
  if (env.DATABASE_URL?.trim() && !allowUrlOverride) {
    const leftover = tryParse(env.DATABASE_URL)
    if (leftover && leftover.hostname !== pg.hostname) {
      console.warn(
        `[env] Ignoring DATABASE_URL (host=${leftover.hostname}); using POSTGRES_HOST=${pg.hostname}. ` +
          `Set CONNECTION_URLS=1 only if you really need raw URLs.`,
      )
    }
  }

  return {
    databaseUrl,
    redisUrl,
    summary: {
      postgres: `${pg.hostname}:${pg.port || '5432'}${pg.pathname}`,
      redis: `${rd.hostname}:${rd.port || '6379'}`,
      source: 'parts',
    },
  }
}

export function logConnectionTargets(targets: ConnectionTargets, label = 'env'): void {
  const { summary } = targets
  console.log(
    `[${label}] postgres=${summary.postgres} redis=${summary.redis} source=${summary.source}`,
  )
}
