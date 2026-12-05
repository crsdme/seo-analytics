import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios'

import { createApiErrorFromResponse } from './errors'

const baseURL = import.meta.env.VITE_API_URL ?? 'http://localhost:3001'

export const api = axios.create({
  baseURL,
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
})

type RetryConfig = InternalAxiosRequestConfig & { _retry?: boolean }

let refreshPromise: Promise<void> | null = null

function isAuthBootstrapUrl(url?: string) {
  if (!url) return false
  return (
    url.includes('/api/auth/login')
    || url.includes('/api/auth/refresh')
    || url.includes('/api/auth/logout')
  )
}

async function refreshSession() {
  if (!refreshPromise) {
    refreshPromise = api
      .post('/api/auth/refresh')
      .then(() => undefined)
      .finally(() => {
        refreshPromise = null
      })
  }
  return refreshPromise
}

api.interceptors.request.use((config) => {
  // Let the browser set multipart boundary — default JSON content-type breaks uploads
  if (typeof FormData !== 'undefined' && config.data instanceof FormData) {
    if (config.headers) {
      delete config.headers['Content-Type']
    }
  }
  return config
})

api.interceptors.response.use(
  (res) => res,
  async (error: AxiosError) => {
    const original = error.config as RetryConfig | undefined
    const status = error.response?.status

    if (
      status === 401
      && original
      && !original._retry
      && !isAuthBootstrapUrl(original.url)
    ) {
      original._retry = true
      try {
        await refreshSession()
        return api(original)
      }
      catch {
        // fall through to mapped error
      }
    }

    const data = error.response?.data
    if (data && typeof data === 'object') {
      return Promise.reject(createApiErrorFromResponse({
        message: typeof (data as { message?: unknown }).message === 'string'
          ? (data as { message: string }).message
          : undefined,
        code: typeof (data as { code?: unknown }).code === 'number'
          ? (data as { code: number }).code
          : error.response?.status,
        data: (data as { data?: unknown }).data,
      }))
    }
    return Promise.reject(createApiErrorFromResponse({
      message: error.message || 'Request failed',
      code: error.response?.status,
    }))
  },
)
