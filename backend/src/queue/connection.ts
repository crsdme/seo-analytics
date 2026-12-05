import { Redis } from 'ioredis'
import { env } from '../config/env.js'

let connection: Redis | null = null

export function getRedisConnection(): Redis {
  if (!connection) {
    connection = new Redis(env.REDIS_URL, { maxRetriesPerRequest: null })
  }
  return connection
}
