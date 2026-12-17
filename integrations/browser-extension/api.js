/* exported seoApi */

const AUTH_STORAGE = 'seoAppAuth'
const DEFAULT_BASE_URL = 'http://localhost:3001'

/**
 * @typedef {{
 *   baseUrl: string
 *   accessToken: string | null
 *   refreshToken: string | null
 *   user: { id: string, login: string, name: string, permissions: string[] } | null
 * }} SeoAuthState
 */

/** @type {SeoAuthState} */
const DEFAULT_AUTH = {
  baseUrl: DEFAULT_BASE_URL,
  accessToken: null,
  refreshToken: null,
  user: null,
}

/** @type {SeoAuthState} */
let authState = { ...DEFAULT_AUTH }

/** @type {Promise<boolean> | null} */
let refreshInFlight = null

function normalizeBaseUrl(raw) {
  const trimmed = String(raw ?? '').trim().replace(/\/+$/, '').replace(/\/api$/, '')
  if (!trimmed) return ''
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  return `http://${trimmed}`
}

async function loadAuth() {
  const stored = await chrome.storage.local.get([AUTH_STORAGE])
  const saved = stored[AUTH_STORAGE]
  if (saved && typeof saved === 'object') {
    authState = {
      baseUrl: normalizeBaseUrl(saved.baseUrl) || DEFAULT_BASE_URL,
      accessToken: typeof saved.accessToken === 'string' ? saved.accessToken : null,
      refreshToken: typeof saved.refreshToken === 'string' ? saved.refreshToken : null,
      user: saved.user && typeof saved.user === 'object' ? saved.user : null,
    }
  }
  else {
    authState = { ...DEFAULT_AUTH }
  }
  return authState
}

async function saveAuth(next) {
  authState = { ...authState, ...next }
  await chrome.storage.local.set({ [AUTH_STORAGE]: authState })
  return authState
}

function getAuthState() {
  return authState
}

function isConnected() {
  return Boolean(authState.baseUrl && authState.accessToken && authState.user)
}

async function parseJsonSafe(res) {
  try {
    return await res.json()
  }
  catch {
    return null
  }
}

async function postJson(url, body) {
  try {
    return await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
  }
  catch {
    throw new Error(`Server is unreachable: ${new URL(url).origin}`)
  }
}

async function login(baseUrl, loginName, password) {
  const url = normalizeBaseUrl(baseUrl)
  if (!url) throw new Error('Enter server URL')
  if (!loginName?.trim() || !password) throw new Error('Enter login and password')

  const res = await postJson(`${url}/api/auth/token`, { login: loginName.trim(), password })
  const body = await parseJsonSafe(res)

  if (res.status === 404) {
    throw new Error('Token login is not available on this server — restart or update the backend')
  }
  if (!body) {
    throw new Error('Not an SEO App API — check the server URL and port')
  }
  if (!res.ok) {
    throw new Error(body.message || `Login failed (${res.status})`)
  }
  if (!body.data?.accessToken || !body.data?.user) {
    throw new Error('Server did not return a token — restart or update the backend')
  }

  await saveAuth({
    baseUrl: url,
    accessToken: body.data.accessToken,
    refreshToken: body.data.refreshToken ?? null,
    user: body.data.user,
  })
  return authState
}

async function refreshSession() {
  if (!authState.baseUrl || !authState.refreshToken) return false
  if (refreshInFlight) return refreshInFlight

  refreshInFlight = (async () => {
    try {
      const res = await postJson(`${authState.baseUrl}/api/auth/token/refresh`, {
        refreshToken: authState.refreshToken,
      })
      const body = await parseJsonSafe(res)
      if (!res.ok || !body?.data?.accessToken) {
        await saveAuth({ accessToken: null, refreshToken: null, user: null })
        return false
      }
      await saveAuth({
        accessToken: body.data.accessToken,
        refreshToken: body.data.refreshToken ?? authState.refreshToken,
        user: body.data.user ?? authState.user,
      })
      return true
    }
    catch {
      return false
    }
    finally {
      refreshInFlight = null
    }
  })()

  return refreshInFlight
}

async function logout() {
  projectsCache = null
  await saveAuth({ accessToken: null, refreshToken: null, user: null })
}

async function apiFetch(path, options = {}, retried = false) {
  if (!authState.baseUrl || !authState.accessToken) {
    throw new Error('Not connected to SEO App')
  }
  const headers = new Headers(options.headers || {})
  headers.set('Authorization', `Bearer ${authState.accessToken}`)
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  let res
  try {
    res = await fetch(`${authState.baseUrl}${path}`, { ...options, headers })
  }
  catch {
    throw new Error(`Server is unreachable: ${authState.baseUrl}`)
  }

  if (res.status === 401 && !retried && authState.refreshToken) {
    const refreshed = await refreshSession()
    if (refreshed) return apiFetch(path, options, true)
  }

  const body = await parseJsonSafe(res)
  if (!res.ok) {
    if (res.status === 401) {
      await saveAuth({ accessToken: null, refreshToken: null, user: null })
    }
    throw new Error(body?.message || `Request failed (${res.status})`)
  }
  return body?.data ?? body
}

/** @returns {Promise<'ok' | 'expired' | 'offline'>} */
async function verifySession() {
  if (!isConnected()) return 'expired'
  try {
    const data = await apiFetch('/api/auth/me')
    if (data?.user) await saveAuth({ user: data.user })
    return 'ok'
  }
  catch {
    return isConnected() ? 'offline' : 'expired'
  }
}

function normalizePageUrl(raw) {
  try {
    const u = new URL(raw)
    u.hash = ''
    let pathname = u.pathname.replace(/\/+$/, '') || '/'
    return `${u.origin.toLowerCase()}${pathname}${u.search}`
  }
  catch {
    return String(raw ?? '').trim().replace(/\/+$/, '')
  }
}

async function findSitePageByUrl(rawUrl) {
  if (!isConnected() || !rawUrl) return null
  const target = normalizePageUrl(rawUrl)
  let search = rawUrl
  try {
    const u = new URL(rawUrl)
    search = `${u.origin}${u.pathname.replace(/\/+$/, '') || '/'}`
  }
  catch {
    // keep rawUrl
  }

  const list = await apiFetch(`/api/site-pages/get?search=${encodeURIComponent(search)}&limit=10&archived=all`)
  const items = Array.isArray(list?.items) ? list.items : []
  const match = items.find(item => normalizePageUrl(item.url) === target)
    || items.find((item) => {
      try {
        const a = new URL(item.url)
        const b = new URL(rawUrl)
        return a.origin.toLowerCase() === b.origin.toLowerCase()
          && (a.pathname.replace(/\/+$/, '') || '/') === (b.pathname.replace(/\/+$/, '') || '/')
      }
      catch {
        return false
      }
    })
  if (!match?.id) return null
  return apiFetch(`/api/site-pages/one?id=${encodeURIComponent(match.id)}`)
}

let projectsCache = null

async function getProjects({ force = false } = {}) {
  if (!force && Array.isArray(projectsCache)) return projectsCache
  const data = await apiFetch('/api/projects/get?limit=100')
  projectsCache = Array.isArray(data?.items) ? data.items : []
  return projectsCache
}

function normalizeHost(raw) {
  const str = String(raw ?? '').trim().toLowerCase()
  if (!str) return ''
  try {
    const u = new URL(/^https?:\/\//.test(str) ? str : `https://${str}`)
    return u.hostname.replace(/^www\./, '')
  }
  catch {
    return str.replace(/^www\./, '').split('/')[0]
  }
}

async function findProjectByUrl(rawUrl) {
  if (!isConnected() || !rawUrl) return null
  const host = normalizeHost(rawUrl)
  if (!host) return null
  const projects = await getProjects()
  return projects.find(p => normalizeHost(p.domain) === host) || null
}

async function createSitePage(projectId, url) {
  return apiFetch('/api/site-pages/create', {
    method: 'POST',
    body: JSON.stringify({ projectId, url }),
  })
}

async function addPageKeyword(sitePageId, keyword) {
  return apiFetch('/api/site-pages/keywords/create', {
    method: 'POST',
    body: JSON.stringify({ sitePageId, keyword }),
  })
}

async function removePageKeyword(id) {
  return apiFetch('/api/site-pages/keywords/remove', {
    method: 'POST',
    body: JSON.stringify({ ids: [id] }),
  })
}

async function getSitePageCockpit(sitePageId, period = '28d') {
  return apiFetch(`/api/site-pages/cockpit?sitePageId=${encodeURIComponent(sitePageId)}&period=${encodeURIComponent(period)}`)
}

async function auditSitePage(sitePageId) {
  return apiFetch('/api/site-pages/audit', {
    method: 'POST',
    body: JSON.stringify({ ids: [sitePageId] }),
  })
}

async function syncSitePageReference(sitePageId) {
  return apiFetch('/api/site-pages/sync-reference', {
    method: 'POST',
    body: JSON.stringify({ ids: [sitePageId] }),
  })
}

window.seoApi = {
  DEFAULT_BASE_URL,
  loadAuth,
  getAuthState,
  isConnected,
  login,
  logout,
  refreshSession,
  verifySession,
  apiFetch,
  findSitePageByUrl,
  getProjects,
  findProjectByUrl,
  createSitePage,
  addPageKeyword,
  removePageKeyword,
  getSitePageCockpit,
  auditSitePage,
  syncSitePageReference,
}
