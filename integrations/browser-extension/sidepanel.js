/* global parseLivePage */

const KEYWORDS_STORAGE = 'seoAppLiveKeywords'
const THEME_STORAGE = 'seoAppLiveTheme'
const TAB_IDS = ['overview', 'meta', 'images', 'links', 'headings', 'content', 'keywords']

/** @type {ReturnType<typeof parseLivePage> | null} */
let pageData = null
/** @type {string[]} */
let keywords = []
/** @type {'system' | 'light' | 'dark'} */
let themePref = 'system'
let activeTab = 'overview'
let scanning = false
/** @type {number | null} */
let boundTabId = null
/** @type {string | null} */
let boundTabUrl = null
/** @type {ReturnType<typeof setTimeout> | null} */
let scanTimer = null
/** Re-run after an in-flight scan if a forced refresh arrived meanwhile. */
let pendingForceScan = false

const el = {
  path: document.getElementById('page-path'),
  url: document.getElementById('page-url'),
  status: document.getElementById('scan-status'),
  refresh: document.getElementById('btn-refresh'),
  theme: document.getElementById('btn-theme'),
  tabs: document.getElementById('tabs'),
}

function systemPrefersDark() {
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

function effectiveDark() {
  if (themePref === 'dark') return true
  if (themePref === 'light') return false
  return systemPrefersDark()
}

function applyTheme() {
  const dark = effectiveDark()
  document.documentElement.classList.toggle('dark', dark)
  document.documentElement.dataset.theme = themePref
  if (el.theme) {
    el.theme.textContent = dark ? '☀' : '☾'
    el.theme.title = dark ? 'Switch to light' : 'Switch to dark'
    el.theme.setAttribute('aria-label', el.theme.title)
  }
}

async function setThemePref(next) {
  themePref = next
  await chrome.storage.local.set({ [THEME_STORAGE]: themePref })
  applyTheme()
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function dash(value) {
  const s = value == null ? '' : String(value).trim()
  return s ? escapeHtml(s) : '—'
}

function setStatus(text, isError = false) {
  el.status.textContent = text
  el.status.style.color = isError ? 'var(--destructive)' : ''
}

function chip(label, value, tone = 'muted') {
  return `
    <div class="chip ${tone}">
      <div class="chip-label">${escapeHtml(label)}</div>
      <div class="chip-value">${escapeHtml(value)}</div>
    </div>
  `
}

function infoCard(label, value, { mono = false, hint = null } = {}) {
  const labelBlock = hint
    ? `
      <div class="card-label-row">
        <div class="card-label">${escapeHtml(label)}</div>
        <div class="card-hint">${escapeHtml(hint)}</div>
      </div>
    `
    : `<div class="card-label">${escapeHtml(label)}</div>`
  return `
    <div class="card">
      ${labelBlock}
      <div class="card-value${mono ? ' mono' : ''}">${dash(value)}</div>
    </div>
  `
}

function stat(label, value) {
  return `
    <div class="stat">
      <div class="stat-label">${escapeHtml(label)}</div>
      <div class="stat-value">${escapeHtml(String(value))}</div>
    </div>
  `
}

function badge(text, variant = '') {
  return `<span class="badge ${variant}">${escapeHtml(text)}</span>`
}

function emptyState(message) {
  return `<div class="empty">${escapeHtml(message)}</div>`
}

function phraseIn(haystack, phrase) {
  if (!haystack || !phrase) return false
  return haystack.toLowerCase().includes(phrase.toLowerCase())
}

function keywordChecks(data) {
  const title = data?.title || ''
  const h1 = data?.h1 || ''
  const body = data?.textExcerpt || ''
  return keywords.map((phrase) => ({
    phrase,
    inTitle: phraseIn(title, phrase),
    inH1: phraseIn(h1, phrase),
    inBody: phraseIn(body, phrase),
  }))
}

function renderHeader() {
  if (!pageData) {
    el.path.textContent = '—'
    el.url.textContent = '—'
    el.url.removeAttribute('href')
    return
  }
  el.path.textContent = pageData.path || '/'
  el.url.textContent = pageData.url
  el.url.href = pageData.url
}

function renderOverview() {
  const root = document.getElementById('tab-overview')
  if (!pageData) {
    root.innerHTML = emptyState('No data. Open an http(s) page — the panel updates automatically.')
    return
  }

  const checks = keywordChecks(pageData)
  const present = checks.filter(c => c.inTitle || c.inH1 || c.inBody).length
  const kwTone = keywords.length === 0 ? 'muted' : present > 0 ? 'ok' : 'warn'
  const kwValue = keywords.length === 0
    ? 'No local phrases'
    : `${present}/${keywords.length} on page`

  const titleTone = pageData.title ? 'ok' : 'warn'
  const h1Tone = pageData.h1 ? 'ok' : 'warn'
  const links = pageData.linksSummary
  const images = pageData.imagesSummary

  const preview = checks.slice(0, 8)
  const kwTable = checks.length === 0
    ? emptyState('Add phrases in the Keywords tab')
    : `
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Keyword</th>
              <th>Title</th>
              <th>H1</th>
              <th>Body</th>
            </tr>
          </thead>
          <tbody>
            ${preview.map(c => `
              <tr>
                <td>${escapeHtml(c.phrase)}</td>
                <td>${c.inTitle ? badge('✓', 'ok') : '<span class="muted">—</span>'}</td>
                <td>${c.inH1 ? badge('✓', 'ok') : '<span class="muted">—</span>'}</td>
                <td>${c.inBody ? badge('✓', 'ok') : '<span class="muted">—</span>'}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
      ${checks.length > preview.length
        ? `<button type="button" class="btn btn-sm" data-goto="keywords">+${checks.length - preview.length} more…</button>`
        : ''}
    `

  root.innerHTML = `
    <div class="health">
      ${chip('Title', pageData.title ? 'OK' : 'Missing', titleTone)}
      ${chip('H1', pageData.h1 ? 'OK' : 'Missing', h1Tone)}
      ${chip('Links', String(links?.total ?? 0), links?.total ? 'ok' : 'muted')}
      ${chip('Images', `${images?.withoutAlt ?? 0} without ALT`, images?.withoutAlt ? 'warn' : 'ok')}
      ${chip('Keywords', kwValue, kwTone)}
    </div>
    <div class="grid">
      ${infoCard('Title', pageData.title, {
        hint: pageData.title?.length ? `${pageData.title.length} chars` : null,
      })}
      ${infoCard('Meta description', pageData.metaDescription, {
        hint: pageData.metaDescription?.length ? `${pageData.metaDescription.length} chars` : null,
      })}
      ${infoCard('H1', pageData.h1)}
      <div class="grid cols-2">
        ${infoCard('Internal links', String(links?.internal ?? 0))}
        ${infoCard('External links', String(links?.external ?? 0))}
        ${infoCard('Images with ALT', String(images?.withAlt ?? 0))}
        ${infoCard('Images without ALT', String(images?.withoutAlt ?? 0))}
        ${infoCard('Keywords (local)', String(keywords.length))}
        ${infoCard('Scanned at', pageData.scannedAt ? new Date(pageData.scannedAt).toLocaleString() : '—')}
      </div>
    </div>
    <h2 class="section-title">Keywords</h2>
    ${kwTable}
  `

  root.querySelector('[data-goto="keywords"]')?.addEventListener('click', () => setTab('keywords'))
}

function renderMeta() {
  const root = document.getElementById('tab-meta')
  if (!pageData) {
    root.innerHTML = emptyState('No data. Open an http(s) page.')
    return
  }

  const titleLen = pageData.title?.length ?? 0
  const descLen = pageData.metaDescription?.length ?? 0

  root.innerHTML = `
    <div class="grid">
      ${infoCard('Title', pageData.title, { hint: titleLen ? `${titleLen} chars` : null })}
      ${infoCard('Meta description', pageData.metaDescription, { hint: descLen ? `${descLen} chars` : null })}
      <div class="grid cols-2">
        ${infoCard('H1', pageData.h1)}
        ${infoCard('Robots', pageData.metaRobots)}
      </div>
      ${infoCard('Canonical', pageData.canonical, { mono: true })}
    </div>
    <div class="card">
      <div class="card-label">Hreflang</div>
      ${!pageData.hreflang?.length
        ? '<div class="card-value muted">—</div>'
        : `
          <div class="stack-list" style="margin-top:8px">
            ${pageData.hreflang.map(item => `
              <div class="stack-item">
                <div class="badge-row">${badge(item.lang, 'outline')}</div>
                <a class="stack-url" href="${escapeHtml(item.href)}" target="_blank" rel="noreferrer">${escapeHtml(item.href)}</a>
              </div>
            `).join('')}
          </div>
        `}
    </div>
  `
}

function renderImages() {
  const root = document.getElementById('tab-images')
  if (!pageData) {
    root.innerHTML = emptyState('No data. Open an http(s) page.')
    return
  }
  const summary = pageData.imagesSummary
  const images = pageData.images || []

  root.innerHTML = `
    <div class="grid cols-3">
      ${stat('Total', summary?.total ?? 0)}
      ${stat('With ALT', summary?.withAlt ?? 0)}
      ${stat('Without ALT', summary?.withoutAlt ?? 0)}
    </div>
    ${images.length === 0
      ? emptyState('No images')
      : `
        <div class="stack-list">
          ${images.map(img => `
            <div class="stack-item">
              <a class="stack-url" href="${escapeHtml(img.src)}" target="_blank" rel="noreferrer">${escapeHtml(img.src)}</a>
              <div class="badge-row">
                ${img.hasAlt ? badge(img.alt || 'ALT') : badge('missing ALT', 'warn')}
                ${img.width != null || img.height != null
                  ? badge(`${img.width ?? '—'}×${img.height ?? '—'}`, 'outline')
                  : ''}
              </div>
            </div>
          `).join('')}
        </div>
      `}
  `
}

function renderLinks() {
  const root = document.getElementById('tab-links')
  if (!pageData) {
    root.innerHTML = emptyState('No data. Open an http(s) page.')
    return
  }
  const s = pageData.linksSummary
  const links = pageData.links || []

  root.innerHTML = `
    <div class="grid cols-3">
      ${stat('Total', s?.total ?? 0)}
      ${stat('Internal', s?.internal ?? 0)}
      ${stat('External', s?.external ?? 0)}
      ${stat('Dofollow', s?.dofollow ?? 0)}
      ${stat('Nofollow', s?.nofollow ?? 0)}
      ${stat('Duplicate', s?.duplicate ?? 0)}
    </div>
    ${links.length === 0
      ? emptyState('No links')
      : `
        <div class="stack-list">
          ${links.map(link => `
            <div class="stack-item">
              <div class="stack-title">${dash(link.anchor)}</div>
              <a class="stack-url" href="${escapeHtml(link.href)}" target="_blank" rel="noreferrer">${escapeHtml(link.href)}</a>
              <div class="badge-row">
                ${badge(link.type)}
                ${badge(link.isDofollow ? 'dofollow' : 'nofollow', link.isDofollow ? '' : 'outline')}
                ${link.isDuplicate ? badge('duplicate', 'outline') : ''}
              </div>
              ${link.rel?.length ? `<div class="stack-meta">rel: ${escapeHtml(link.rel.join(' '))}</div>` : ''}
            </div>
          `).join('')}
        </div>
      `}
  `
}

function renderHeadings() {
  const root = document.getElementById('tab-headings')
  if (!pageData) {
    root.innerHTML = emptyState('No data. Open an http(s) page.')
    return
  }
  const s = pageData.headingsSummary || {}
  const headings = pageData.headings || []
  const levels = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6']

  root.innerHTML = `
    <div class="grid cols-3">
      ${levels.map(level => stat(level.toUpperCase(), s[level] ?? 0)).join('')}
    </div>
    ${headings.length === 0
      ? emptyState('No headings')
      : `
        <ol class="heading-list">
          ${headings.map(h => `
            <li class="heading-item" style="padding-left:${(h.level - 1) * 12}px">
              ${badge(`H${h.level}`, 'outline')}
              <span class="heading-text">${dash(h.text)}</span>
            </li>
          `).join('')}
        </ol>
      `}
  `
}

function renderContent() {
  const root = document.getElementById('tab-content')
  if (!pageData) {
    root.innerHTML = emptyState('No data. Open an http(s) page.')
    return
  }
  const excerpt = pageData.textExcerpt || ''
  root.innerHTML = `
    <div class="card">
      <div class="card-label-row">
        <div class="card-label">Live text excerpt</div>
        <div class="card-hint">${escapeHtml(excerpt ? `${excerpt.length} chars · ${pageData.host || ''}` : (pageData.host || '—'))}</div>
      </div>
      <pre class="excerpt">${excerpt ? escapeHtml(excerpt) : '—'}</pre>
    </div>
  `
}

function renderKeywords() {
  const root = document.getElementById('tab-keywords')
  const checks = pageData ? keywordChecks(pageData) : keywords.map(phrase => ({
    phrase,
    inTitle: false,
    inH1: false,
    inBody: false,
  }))

  root.innerHTML = `
    <div class="kw-form">
      <label class="section-title" for="kw-input">Local phrases (one per line)</label>
      <textarea id="kw-input" placeholder="buy headphones&#10;free shipping">${escapeHtml(keywords.join('\n'))}</textarea>
      <div class="kw-actions">
        <button type="button" class="btn btn-primary btn-sm" id="kw-save">Save</button>
        <button type="button" class="btn btn-sm" id="kw-clear">Clear</button>
        <span class="muted">${keywords.length} phrases · stored in the extension</span>
      </div>
    </div>
    ${!pageData
      ? emptyState('Open a page to see Title / H1 / Body presence')
      : checks.length === 0
        ? emptyState('Add phrases above')
        : `
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Keyword</th>
                  <th>Title</th>
                  <th>H1</th>
                  <th>Body</th>
                </tr>
              </thead>
              <tbody>
                ${checks.map(c => `
                  <tr>
                    <td>${escapeHtml(c.phrase)}</td>
                    <td>${c.inTitle ? badge('✓', 'ok') : '<span class="muted">—</span>'}</td>
                    <td>${c.inH1 ? badge('✓', 'ok') : '<span class="muted">—</span>'}</td>
                    <td>${c.inBody ? badge('✓', 'ok') : '<span class="muted">—</span>'}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        `}
  `

  document.getElementById('kw-save')?.addEventListener('click', async () => {
    const raw = /** @type {HTMLTextAreaElement} */ (document.getElementById('kw-input')).value
    keywords = raw
      .split(/\r?\n/)
      .map(s => s.trim())
      .filter(Boolean)
    await chrome.storage.local.set({ [KEYWORDS_STORAGE]: keywords })
    renderAll()
    setStatus(`Saved ${keywords.length} phrases`)
  })

  document.getElementById('kw-clear')?.addEventListener('click', async () => {
    keywords = []
    await chrome.storage.local.set({ [KEYWORDS_STORAGE]: [] })
    renderAll()
  })
}

function renderAll() {
  renderHeader()
  renderOverview()
  renderMeta()
  renderImages()
  renderLinks()
  renderHeadings()
  renderContent()
  renderKeywords()
}

function setTab(id) {
  if (!TAB_IDS.includes(id)) id = 'overview'
  activeTab = id
  document.querySelectorAll('.tab').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === id)
  })
  document.querySelectorAll('.panel').forEach((panel) => {
    panel.classList.toggle('active', panel.id === `tab-${id}`)
  })
}

async function getActiveTab() {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true })
  return tabs[0] ?? null
}

function canScanUrl(url) {
  if (!url) return false
  return url.startsWith('http://') || url.startsWith('https://')
}

/**
 * Side panel should always reflect the focused browser tab.
 * Debounce + skip same tab+url only for tab switches (not reloads / navigations).
 */
function scheduleScanActiveTab(reason = 'manual') {
  if (scanTimer) clearTimeout(scanTimer)
  // Reload/navigation needs a short wait so the new document is injectable.
  const delay = reason === 'manual' ? 0 : reason === 'updated' ? 280 : 180
  const force = reason === 'manual' || reason === 'updated'
  scanTimer = setTimeout(() => {
    scanTimer = null
    void scanActiveTab({ force })
  }, delay)
}

async function scanActiveTab({ force = false, attempt = 0 } = {}) {
  if (scanning) {
    if (force) pendingForceScan = true
    return
  }
  const tab = await getActiveTab()
  if (!tab?.id) {
    setStatus('No active tab', true)
    return
  }
  if (!canScanUrl(tab.url)) {
    boundTabId = tab.id
    boundTabUrl = tab.url ?? null
    pageData = null
    renderAll()
    setStatus('Open a regular http(s) page (not chrome://)', true)
    return
  }

  if (!force && boundTabId === tab.id && boundTabUrl === tab.url && pageData) {
    return
  }

  scanning = true
  if (el.refresh) {
    el.refresh.disabled = true
    el.refresh.classList.add('is-busy')
  }
  setStatus('Refreshing…')

  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: parseLivePage,
    })
    const result = results?.[0]?.result
    if (!result) {
      throw new Error('Empty response from page')
    }
    boundTabId = tab.id
    boundTabUrl = tab.url ?? result.url
    pageData = result
    renderAll()
    setStatus(`Done · ${new Date(result.scannedAt).toLocaleTimeString()}`)
  }
  catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    // Document may still be swapping after reload — retry once shortly.
    if (force && attempt < 1) {
      scanning = false
      if (el.refresh) {
        el.refresh.disabled = false
        el.refresh.classList.remove('is-busy')
      }
      setTimeout(() => {
        void scanActiveTab({ force: true, attempt: attempt + 1 })
      }, 450)
      return
    }
    setStatus(`Error: ${message}`, true)
  }
  finally {
    if (scanning) {
      scanning = false
      if (el.refresh) {
        el.refresh.disabled = false
        el.refresh.classList.remove('is-busy')
      }
      if (pendingForceScan) {
        pendingForceScan = false
        scheduleScanActiveTab('manual')
      }
    }
  }
}

el.tabs?.addEventListener('click', (event) => {
  const btn = event.target.closest('.tab')
  if (!btn?.dataset.tab) return
  setTab(btn.dataset.tab)
})

el.refresh?.addEventListener('click', () => {
  scheduleScanActiveTab('manual')
})

el.theme?.addEventListener('click', () => {
  const next = effectiveDark() ? 'light' : 'dark'
  void setThemePref(next)
})

chrome.tabs.onActivated.addListener(() => {
  scheduleScanActiveTab('activated')
})

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (!tab.active) return

  // Same URL after F5/reload — drop the cache so complete rescans.
  if (changeInfo.status === 'loading' && boundTabId === tabId) {
    boundTabUrl = null
    return
  }

  if (changeInfo.status === 'complete' || changeInfo.url != null) {
    scheduleScanActiveTab('updated')
  }
})

window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
  if (themePref === 'system') applyTheme()
})

async function init() {
  const stored = await chrome.storage.local.get([KEYWORDS_STORAGE, THEME_STORAGE])
  keywords = Array.isArray(stored[KEYWORDS_STORAGE]) ? stored[KEYWORDS_STORAGE] : []
  const savedTheme = stored[THEME_STORAGE]
  themePref = savedTheme === 'light' || savedTheme === 'dark' || savedTheme === 'system'
    ? savedTheme
    : 'system'
  applyTheme()
  setTab('overview')
  renderAll()
  scheduleScanActiveTab('manual')
}

void init()
