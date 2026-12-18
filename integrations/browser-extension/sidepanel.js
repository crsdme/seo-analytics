/* global icon, mountIcons, seoApi, parseLivePage, validateSchemaItem, summarizeSchema, highlightJson, formatSchemaAsScript, buildAllSchemasScript */

const KEYWORDS_STORAGE = 'seoAppLiveKeywords'
const THEME_STORAGE = 'seoAppLiveTheme'
const TABS_STORAGE = 'seoAppLiveVisibleTabs'
const TAB_IDS = ['overview', 'meta', 'images', 'links', 'headings', 'content', 'schema', 'keywords', 'stats']
const TAB_LABELS = {
  overview: 'Overview',
  meta: 'Meta',
  images: 'Images',
  links: 'Links',
  headings: 'Headings',
  content: 'Content',
  schema: 'Schema',
  keywords: 'Keywords',
  stats: 'Stats',
}
const TAB_ICONS = {
  overview: 'overview',
  meta: 'meta',
  images: 'image',
  links: 'link',
  headings: 'heading',
  content: 'text',
  schema: 'braces',
  keywords: 'tag',
  stats: 'bar-chart',
}

/** @type {ReturnType<typeof parseLivePage> | null} */
let pageData = null
/** @type {string[]} */
let keywords = []
/** @type {'system' | 'light' | 'dark'} */
let themePref = 'system'
/** Sections shown in the tab bar; user-customizable in settings, at least one always stays enabled. */
let visibleTabs = [...TAB_IDS]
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
/** Schema cards / source boxes the user expanded and active search query; kept across rescans of the same URL. */
const schemaUi = { url: null, openCards: new Set(), openSources: new Set(), query: '' }

const el = {
  path: document.getElementById('page-path'),
  url: document.getElementById('page-url'),
  status: document.getElementById('scan-status'),
  settings: document.getElementById('btn-settings'),
  connDot: document.getElementById('conn-dot'),
  settingsView: document.getElementById('settings-view'),
  liveView: document.getElementById('live-view'),
  refresh: document.getElementById('btn-refresh'),
  theme: document.getElementById('btn-theme'),
  tabs: document.getElementById('tabs'),
}

let settingsOpen = false
let authBusy = false
let authError = ''

/**
 * Synced SEO App data for the currently scanned URL.
 * @type {{
 *   url: string | null,
 *   status: 'idle' | 'loading' | 'matched' | 'not_found' | 'error',
 *   page: any | null,
 *   error: string | null,
 *   addingProject: boolean,
 *   projects: any[] | null,
 * }}
 */
const appSync = {
  url: null,
  status: 'idle',
  page: null,
  matchedProject: null,
  adding: false,
  error: null,
  cockpitPageId: null,
  cockpitStatus: 'idle',
  cockpit: null,
  cockpitError: null,
  actionBusy: false,
}
let appSyncSeq = 0

function normalizeCompareText(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim()
}

/** @returns {'match' | 'unmatch' | null} */
function compareExpected(liveVal, expectedVal) {
  const exp = normalizeCompareText(expectedVal)
  if (!exp) return null
  const live = normalizeCompareText(liveVal)
  return live === exp ? 'match' : 'unmatch'
}

function getMetaComparison(data, page) {
  const ref = page?.reference
  if (!ref || !data) return { title: null, description: null, h1: null, unmatchCount: 0 }
  const title = compareExpected(data.title, ref.expectedTitle)
  const description = compareExpected(data.metaDescription, ref.expectedMetaDescription)
  const h1 = compareExpected(data.h1, ref.expectedH1)
  const unmatchCount = [title, description, h1].filter(s => s === 'unmatch').length
  return { title, description, h1, unmatchCount }
}

function resetAppSync() {
  appSyncSeq += 1
  appSync.url = null
  appSync.status = 'idle'
  appSync.page = null
  appSync.matchedProject = null
  appSync.adding = false
  appSync.error = null
  appSync.cockpitPageId = null
  appSync.cockpitStatus = 'idle'
  appSync.cockpit = null
  appSync.cockpitError = null
  appSync.actionBusy = false
}

async function loadCockpitIfNeeded({ force = false } = {}) {
  const pageId = appSync.page?.id
  if (!window.seoApi?.isConnected() || !pageId) return
  if (!force && appSync.cockpitPageId === pageId && (appSync.cockpitStatus === 'ok' || appSync.cockpitStatus === 'loading')) {
    return
  }
  appSync.cockpitPageId = pageId
  appSync.cockpitStatus = 'loading'
  appSync.cockpitError = null
  renderStats()
  try {
    const data = await window.seoApi.getSitePageCockpit(pageId, '28d')
    if (appSync.page?.id !== pageId) return
    appSync.cockpit = data
    appSync.cockpitStatus = 'ok'
  }
  catch (err) {
    if (appSync.page?.id !== pageId) return
    appSync.cockpit = null
    appSync.cockpitStatus = 'error'
    appSync.cockpitError = err instanceof Error ? err.message : String(err)
  }
  renderStats()
}

async function syncAppPage(url, { force = false } = {}) {
  if (!window.seoApi?.isConnected() || !url) {
    resetAppSync()
    return
  }
  if (!force && appSync.url === url && (appSync.status === 'matched' || appSync.status === 'not_found' || appSync.status === 'loading')) {
    return
  }
  const seq = ++appSyncSeq
  appSync.url = url
  appSync.status = 'loading'
  appSync.matchedProject = null
  appSync.adding = false
  appSync.error = null
  renderOverview()
  renderMeta()
  try {
    const page = await window.seoApi.findSitePageByUrl(url)
    if (seq !== appSyncSeq) return
    appSync.page = page
    if (page) {
      appSync.status = 'matched'
    }
    else {
      appSync.matchedProject = await window.seoApi.findProjectByUrl(url)
      if (seq !== appSyncSeq) return
      appSync.status = 'not_found'
    }
  }
  catch (err) {
    if (seq !== appSyncSeq) return
    appSync.page = null
    appSync.matchedProject = null
    appSync.status = 'error'
    appSync.error = err instanceof Error ? err.message : String(err)
  }
  renderOverview()
  renderMeta()
  renderKeywords()
  renderStats()
  if (activeTab === 'stats' && appSync.status === 'matched') {
    void loadCockpitIfNeeded({ force })
  }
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
    el.theme.innerHTML = icon(dark ? 'sun' : 'moon')
    el.theme.title = dark ? 'Switch to light' : 'Switch to dark'
    el.theme.setAttribute('aria-label', el.theme.title)
  }
}

async function setThemePref(next) {
  themePref = next
  await chrome.storage.local.set({ [THEME_STORAGE]: themePref })
  applyTheme()
}

/** Keep only known tab ids, in canonical order; fall back to all tabs for corrupt/empty values. */
function normalizeVisibleTabs(stored) {
  if (!Array.isArray(stored)) return [...TAB_IDS]
  const filtered = TAB_IDS.filter(id => stored.includes(id))
  return filtered.length > 0 ? filtered : [...TAB_IDS]
}

function isTabVisible(id) {
  return visibleTabs.includes(id)
}

function firstVisibleTab() {
  return visibleTabs[0] || 'overview'
}

function applyVisibleTabs() {
  document.querySelectorAll('.tab').forEach((btn) => {
    btn.hidden = !isTabVisible(btn.dataset.tab)
  })
  document.querySelectorAll('.panel').forEach((panel) => {
    const id = panel.id.replace(/^tab-/, '')
    if (!isTabVisible(id)) panel.classList.remove('active')
  })
}

async function saveVisibleTabs() {
  await chrome.storage.local.set({ [TABS_STORAGE]: visibleTabs })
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

/** @param {'idle' | 'busy' | 'ok' | 'error'} state */
function setStatus(text, state = 'idle') {
  el.status.textContent = text
  el.status.classList.toggle('is-busy', state === 'busy')
  el.status.classList.toggle('is-ok', state === 'ok')
  el.status.classList.toggle('is-error', state === 'error')
}

function chip(label, value, tone = 'muted', iconName = null) {
  return `
    <div class="chip ${tone}">
      <div class="chip-label">${iconName ? icon(iconName, 12) : ''}${escapeHtml(label)}</div>
      <div class="chip-value">${escapeHtml(value)}</div>
    </div>
  `
}

function btnLabel(iconName, text) {
  return `${icon(iconName, 14)}<span>${escapeHtml(text)}</span>`
}

function infoCard(label, value, { mono = false, hint = null, badgeHtml = '', extraHtml = '' } = {}) {
  const rightMeta = hint || badgeHtml
    ? `
      <div class="card-label-meta">
        ${badgeHtml}
        ${hint ? `<div class="card-hint">${escapeHtml(hint)}</div>` : ''}
      </div>
    `
    : ''
  const labelBlock = rightMeta
    ? `
      <div class="card-label-row">
        <div class="card-label">${escapeHtml(label)}</div>
        ${rightMeta}
      </div>
    `
    : `<div class="card-label">${escapeHtml(label)}</div>`
  return `
    <div class="card">
      ${labelBlock}
      <div class="card-value${mono ? ' mono' : ''}">${dash(value)}</div>
      ${extraHtml}
    </div>
  `
}

function stat(label, value, tone = '') {
  return `
    <div class="stat${tone ? ` ${tone}` : ''}">
      <div class="stat-label">${escapeHtml(label)}</div>
      <div class="stat-value">${escapeHtml(String(value))}</div>
    </div>
  `
}

function badge(text, variant = '', iconName = null) {
  return `<span class="badge ${variant}">${iconName ? icon(iconName, 11) : ''}${escapeHtml(text)}</span>`
}

function emptyState(message, iconName = 'inbox') {
  return `<div class="empty">${icon(iconName, 22)}<div>${escapeHtml(message)}</div></div>`
}

function phraseIn(haystack, phrase) {
  if (!haystack || !phrase) return false
  return haystack.toLowerCase().includes(phrase.toLowerCase())
}

function keywordChecks(data) {
  const title = data?.title || ''
  const h1 = data?.h1 || ''
  const body = data?.textExcerpt || ''
  const appKeywords = Array.isArray(appSync.page?.keywords) ? appSync.page.keywords : []
  const seen = new Set()
  const rows = []

  for (const kw of appKeywords) {
    const phrase = String(kw.phrase ?? '').trim()
    if (!phrase) continue
    const key = phrase.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    rows.push({
      id: kw.id,
      phrase,
      source: 'app',
      inTitle: phraseIn(title, phrase),
      inH1: phraseIn(h1, phrase),
      inBody: phraseIn(body, phrase),
    })
  }

  for (const raw of keywords) {
    const phrase = String(raw ?? '').trim()
    if (!phrase) continue
    const key = phrase.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    rows.push({
      id: null,
      phrase,
      source: 'local',
      inTitle: phraseIn(title, phrase),
      inH1: phraseIn(h1, phrase),
      inBody: phraseIn(body, phrase),
    })
  }

  return rows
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

function renderAppBar(metaCmp) {
  if (!window.seoApi?.isConnected() || !pageData?.url) return ''

  if (appSync.status === 'loading') {
    return `
      <div class="app-bar">
        <div class="app-bar-info"><span class="muted">Syncing with SEO App…</span></div>
      </div>
    `
  }

  if (appSync.status === 'matched' && appSync.page) {
    const p = appSync.page
    const groups = Array.isArray(p.groups) ? p.groups.slice(0, 2) : []
    const extraGroups = (p.groups?.length ?? 0) - groups.length
    const unmatchPill = metaCmp.unmatchCount > 0 && isTabVisible('meta')
      ? `<button type="button" class="mini-pill is-warn clickable" data-goto="meta" title="View meta differences">${metaCmp.unmatchCount} unmatch</button>`
      : ''
    return `
      <div class="app-bar">
        <div class="app-bar-info">
          <span class="app-bar-project">${escapeHtml(p.projectName || p.projectDomain || 'SEO App')}</span>
          ${groups.map(g => `<span class="mini-pill">${escapeHtml(g.name)}</span>`).join('')}
          ${extraGroups > 0 ? `<span class="mini-pill">+${extraGroups}</span>` : ''}
        </div>
        <div class="app-bar-actions">
          ${unmatchPill}
        </div>
      </div>
    `
  }

  if (appSync.status === 'not_found' && appSync.matchedProject) {
    const pr = appSync.matchedProject
    return `
      <div class="app-bar">
        <div class="app-bar-info">
          <span class="app-bar-project">${escapeHtml(pr.name || pr.domain)}</span>
          <span class="mini-pill">Not tracked</span>
        </div>
        <div class="app-bar-actions">
          <button type="button" id="btn-quick-add-page" class="mini-pill clickable" ${appSync.adding ? 'disabled' : ''}>
            ${appSync.adding ? 'Adding…' : '+ Add page'}
          </button>
        </div>
      </div>
    `
  }

  return ''
}

function unmatchBadge(status) {
  if (status === 'unmatch') return '<span class="mini-pill is-warn">Unmatch</span>'
  return ''
}

function expectedBlock(expectedVal, status) {
  if (!expectedVal || !status) return ''
  const pill = status === 'match'
    ? '<span class="mini-pill is-ok">Match</span>'
    : '<span class="mini-pill is-warn">Unmatch</span>'
  return `
    <div class="expected-box">
      <div class="expected-head">
        <span>Expected (SEO App)</span>
        ${pill}
      </div>
      <div class="expected-val">${escapeHtml(expectedVal)}</div>
    </div>
  `
}

function renderOverview() {
  const root = document.getElementById('tab-overview')
  if (!pageData) {
    root.innerHTML = emptyState('No data. Open an http(s) page — the panel updates automatically.')
    return
  }

  const metaCmp = getMetaComparison(pageData, appSync.page)
  const checks = keywordChecks(pageData)
  const present = checks.filter(c => c.inTitle || c.inH1 || c.inBody).length
  const kwTone = checks.length === 0 ? 'muted' : present > 0 ? 'ok' : 'warn'
  const kwValue = checks.length === 0
    ? 'No phrases'
    : `${present}/${checks.length} on page`

  const titleTone = !pageData.title ? 'warn' : metaCmp.title === 'unmatch' ? 'warn' : 'ok'
  const titleChipVal = !pageData.title ? 'Missing' : metaCmp.title === 'unmatch' ? 'Unmatch' : 'OK'
  const h1Tone = !pageData.h1 ? 'warn' : metaCmp.h1 === 'unmatch' ? 'warn' : 'ok'
  const h1ChipVal = !pageData.h1 ? 'Missing' : metaCmp.h1 === 'unmatch' ? 'Unmatch' : 'OK'
  const links = pageData.linksSummary
  const images = pageData.imagesSummary
  const schemaSummary = summarizeSchema(pageData.schema)
  const schemaTone = schemaSummary.total === 0
    ? 'muted'
    : schemaSummary.errors > 0
      ? 'err'
      : schemaSummary.warnings > 0
        ? 'warn'
        : 'ok'
  const schemaValue = schemaSummary.total === 0
    ? 'None'
    : schemaSummary.errors > 0
      ? `${schemaSummary.total} · ${schemaSummary.errors} err`
      : schemaSummary.warnings > 0
        ? `${schemaSummary.total} · ${schemaSummary.warnings} warn`
        : `${schemaSummary.total} · OK`

  const preview = checks.slice(0, 8)
  const kwTable = checks.length === 0
    ? emptyState(isTabVisible('keywords') ? 'Add phrases in the Keywords tab' : 'No keyword phrases')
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
                <td>${c.inTitle ? badge('', 'ok', 'check') : '<span class="muted">—</span>'}</td>
                <td>${c.inH1 ? badge('', 'ok', 'check') : '<span class="muted">—</span>'}</td>
                <td>${c.inBody ? badge('', 'ok', 'check') : '<span class="muted">—</span>'}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
      ${checks.length > preview.length && isTabVisible('keywords')
        ? `<button type="button" class="btn btn-sm" data-goto="keywords">+${checks.length - preview.length} more…</button>`
        : ''}
    `

  root.innerHTML = `
    ${renderAppBar(metaCmp)}
    <div class="health">
      ${chip('Title', titleChipVal, titleTone, 'meta')}
      ${chip('H1', h1ChipVal, h1Tone, 'heading')}
      ${chip('Links', String(links?.total ?? 0), links?.total ? 'ok' : 'muted', 'link')}
      ${chip('Images', `${images?.withoutAlt ?? 0} without ALT`, images?.withoutAlt ? 'warn' : 'ok', 'image')}
      ${isTabVisible('schema') ? `
      <div class="chip ${schemaTone} clickable" data-goto="schema" role="button" tabindex="0" title="Open Schema tab">
        <div class="chip-label">${icon('braces', 12)}Schema</div>
        <div class="chip-value">${escapeHtml(schemaValue)}</div>
      </div>
      ` : ''}
      ${chip('Keywords', kwValue, kwTone, 'tag')}
    </div>
    <div class="grid">
      ${infoCard('Title', pageData.title, {
        hint: pageData.title?.length ? `${pageData.title.length} chars` : null,
        badgeHtml: unmatchBadge(metaCmp.title),
      })}
      ${infoCard('Meta description', pageData.metaDescription, {
        hint: pageData.metaDescription?.length ? `${pageData.metaDescription.length} chars` : null,
        badgeHtml: unmatchBadge(metaCmp.description),
      })}
      ${infoCard('H1', pageData.h1, {
        badgeHtml: unmatchBadge(metaCmp.h1),
      })}
      <div class="grid cols-2">
        ${infoCard('Internal links', String(links?.internal ?? 0))}
        ${infoCard('External links', String(links?.external ?? 0))}
        ${infoCard('Images with ALT', String(images?.withAlt ?? 0))}
        ${infoCard('Images without ALT', String(images?.withoutAlt ?? 0))}
        ${infoCard('Keywords', String(checks.length))}
        ${infoCard('Scanned at', pageData.scannedAt ? new Date(pageData.scannedAt).toLocaleString() : '—')}
      </div>
    </div>
    <h2 class="section-title">Keywords</h2>
    ${kwTable}
  `

  root.querySelectorAll('[data-goto]').forEach((node) => {
    const target = node.getAttribute('data-goto')
    if (!target) return
    node.addEventListener('click', () => setTab(target))
    if (node.getAttribute('role') === 'button') {
      node.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          setTab(target)
        }
      })
    }
  })

  root.querySelector('#btn-quick-add-page')?.addEventListener('click', async () => {
    const projectId = appSync.matchedProject?.id
    if (!projectId || !pageData?.url || appSync.adding) return
    appSync.adding = true
    renderOverview()
    try {
      await window.seoApi.createSitePage(projectId, pageData.url)
      await syncAppPage(pageData.url, { force: true })
    }
    catch (err) {
      appSync.adding = false
      renderOverview()
      setStatus(`Error: ${err instanceof Error ? err.message : String(err)}`, 'error')
    }
  })
}

function renderMeta() {
  const root = document.getElementById('tab-meta')
  if (!pageData) {
    root.innerHTML = emptyState('No data. Open an http(s) page.')
    return
  }

  const titleLen = pageData.title?.length ?? 0
  const descLen = pageData.metaDescription?.length ?? 0
  const ref = appSync.page?.reference
  const metaCmp = getMetaComparison(pageData, appSync.page)

  root.innerHTML = `
    <div class="grid">
      ${infoCard('Title', pageData.title, {
        hint: titleLen ? `${titleLen} chars` : null,
        extraHtml: expectedBlock(ref?.expectedTitle, metaCmp.title),
      })}
      ${infoCard('Meta description', pageData.metaDescription, {
        hint: descLen ? `${descLen} chars` : null,
        extraHtml: expectedBlock(ref?.expectedMetaDescription, metaCmp.description),
      })}
      <div class="grid cols-2">
        ${infoCard('H1', pageData.h1, {
          extraHtml: expectedBlock(ref?.expectedH1, metaCmp.h1),
        })}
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
                <div class="badge-row">${badge(item.lang, 'outline', 'globe')}</div>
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
      ${stat('Without ALT', summary?.withoutAlt ?? 0, summary?.withoutAlt ? 'warn' : '')}
    </div>
    ${images.length === 0
      ? emptyState('No images', 'image')
      : `
        <div class="stack-list">
          ${images.map(img => `
            <div class="stack-item with-thumb">
              <img class="thumb" src="${escapeHtml(img.src)}" alt="" loading="lazy" referrerpolicy="no-referrer" />
              <div class="stack-body">
                <a class="stack-url" href="${escapeHtml(img.src)}" target="_blank" rel="noreferrer">${escapeHtml(img.src)}</a>
                <div class="badge-row">
                  ${img.hasAlt ? badge(img.alt || 'ALT') : badge('missing ALT', 'warn', 'alert-triangle')}
                  ${img.width != null || img.height != null
                    ? badge(`${img.width ?? '—'}×${img.height ?? '—'}`, 'outline')
                    : ''}
                </div>
              </div>
            </div>
          `).join('')}
        </div>
      `}
  `

  root.querySelectorAll('img.thumb').forEach((img) => {
    img.addEventListener('error', () => {
      img.style.visibility = 'hidden'
    }, { once: true })
  })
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
      ${stat('Duplicate', s?.duplicate ?? 0, s?.duplicate ? 'warn' : '')}
    </div>
    ${links.length === 0
      ? emptyState('No links', 'link')
      : `
        <div class="stack-list">
          ${links.map(link => `
            <div class="stack-item">
              <div class="stack-title">${dash(link.anchor)}</div>
              <a class="stack-url" href="${escapeHtml(link.href)}" target="_blank" rel="noreferrer">${escapeHtml(link.href)}</a>
              <div class="badge-row">
                ${badge(link.type, '', link.type === 'external' ? 'external' : 'link')}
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
      ${levels.map(level => stat(
        level.toUpperCase(),
        s[level] ?? 0,
        level === 'h1' && (s.h1 ?? 0) !== 1 ? 'warn' : '',
      )).join('')}
    </div>
    ${headings.length === 0
      ? emptyState('No headings', 'heading')
      : `
        <ol class="heading-list">
          ${headings.map(h => `
            <li class="heading-item level-${h.level}" style="padding-left:${(h.level - 1) * 12}px">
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

async function copyWithFeedback(text, btn) {
  try {
    await navigator.clipboard.writeText(text)
    if (btn && !btn.classList.contains('is-done')) {
      const prev = btn.innerHTML
      btn.innerHTML = btnLabel('check', 'Copied')
      btn.classList.add('is-done')
      setTimeout(() => {
        btn.innerHTML = prev
        btn.classList.remove('is-done')
      }, 1400)
    }
  }
  catch {
    setStatus('Failed to copy to clipboard', 'error')
  }
}

function parseSchemaQuery(rawQuery) {
  const raw = String(rawQuery || '').trim()
  if (!raw) return null
  const lower = raw.toLowerCase()
  const compact = lower.replace(/\s+/g, '')
  return { raw, lower, compact }
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function matchesSchemaText(text, q) {
  if (!q || text == null) return false
  const hay = String(text).toLowerCase()
  if (hay.includes(q.lower)) return true
  if (q.compact && q.compact !== q.lower && hay.includes(q.compact)) return true
  return false
}

function highlightSchemaText(text, q) {
  const str = String(text ?? '')
  if (!q) return escapeHtml(str)
  const patterns = [escapeRegExp(q.raw)]
  if (q.compact && q.compact !== q.lower) {
    patterns.push(escapeRegExp(q.compact))
  }
  const re = new RegExp(`(${patterns.join('|')})`, 'gi')
  let out = ''
  let lastIndex = 0
  let match
  while ((match = re.exec(str)) !== null) {
    if (match.index > lastIndex) {
      out += escapeHtml(str.slice(lastIndex, match.index))
    }
    out += `<mark class="schema-mark">${escapeHtml(match[0])}</mark>`
    lastIndex = re.lastIndex
    if (match[0].length === 0) break
  }
  if (lastIndex < str.length) {
    out += escapeHtml(str.slice(lastIndex))
  }
  return out
}

function countSchemaValueMatches(val, q, depth = 0) {
  if (!q || val == null) return 0
  if (typeof val === 'boolean' || typeof val === 'number' || typeof val === 'string') {
    return matchesSchemaText(val, q) ? 1 : 0
  }
  if (depth >= 5) return 0
  if (Array.isArray(val)) {
    let count = 0
    for (const item of val) {
      if (item != null && item !== '') {
        count += countSchemaValueMatches(item, q, depth + 1)
      }
    }
    return count
  }
  if (typeof val === 'object') {
    let count = 0
    const keys = Object.keys(val).filter(k => k !== '@context' && val[k] != null && val[k] !== '')
    for (const k of keys) {
      if (matchesSchemaText(k, q)) count += 1
      count += countSchemaValueMatches(val[k], q, depth + 1)
    }
    return count
  }
  return matchesSchemaText(val, q) ? 1 : 0
}

function countSchemaItemMatches(item, v, q) {
  if (!q) return 0
  let count = 0
  const typeTitle = (item.types && item.types.length ? item.types.join(' / ') : 'Unknown')
  if (matchesSchemaText(typeTitle, q)) count += 1
  if (matchesSchemaText(formatFormatLabel(item.format), q)) count += 1
  if (v.parseError) {
    if (matchesSchemaText(v.parseError, q)) count += 1
    if (matchesSchemaText(item.raw, q)) count += 1
    return count
  }
  for (const k of v.filledKeys) {
    if (matchesSchemaText(k, q)) count += 1
    count += countSchemaValueMatches(item.data[k], q, 0)
  }
  for (const f of v.missingRequired) {
    if (matchesSchemaText(f, q)) count += 1
  }
  for (const f of v.missingRecommended) {
    if (matchesSchemaText(f, q)) count += 1
  }
  return count
}

function renderSchemaValue(val, depth = 0, q = null) {
  if (val == null) return '<span class="muted">—</span>'
  if (typeof val === 'boolean' || typeof val === 'number') {
    return `<span class="mono">${highlightSchemaText(String(val), q)}</span>`
  }
  if (typeof val === 'string') {
    const trimmed = val.trim()
    if (!trimmed) return '<span class="muted">—</span>'
    if (/^https?:\/\//i.test(trimmed)) {
      return `<a class="stack-url" href="${escapeHtml(trimmed)}" target="_blank" rel="noreferrer">${highlightSchemaText(trimmed, q)}</a>`
    }
    return highlightSchemaText(trimmed, q)
  }
  if (Array.isArray(val)) {
    const nonEmpty = val.filter(v => v != null && v !== '')
    if (nonEmpty.length === 0) return '<span class="muted">—</span>'
    if (nonEmpty.every(v => typeof v !== 'object')) {
      return nonEmpty.map(v => renderSchemaValue(v, depth + 1, q)).join(', ')
    }
    const label = `[${nonEmpty.length} items]`
    if (depth >= 4) return `<span class="muted">${label}</span>`
    const hasChildMatch = q ? countSchemaValueMatches(nonEmpty, q, depth) > 0 : false
    return `
      <details class="schema-nested"${hasChildMatch ? ' open' : ''}>
        <summary>${label}</summary>
        <div class="schema-props">
          ${nonEmpty.map((item, idx) => {
            const itemMatch = q ? countSchemaValueMatches(item, q, depth + 1) > 0 : false
            return `
              <div class="schema-prop${itemMatch ? ' is-match' : ''}">
                <div class="schema-prop-key">#${idx + 1}</div>
                <div class="schema-prop-val">${renderSchemaValue(item, depth + 1, q)}</div>
              </div>
            `
          }).join('')}
        </div>
      </details>
    `
  }
  if (typeof val === 'object') {
    const keys = Object.keys(val).filter(k => k !== '@context' && val[k] != null && val[k] !== '')
    const typeLabel = val['@type']
      ? (Array.isArray(val['@type']) ? val['@type'].join(', ') : String(val['@type']))
      : 'Object'
    if (depth >= 4) return `<span class="muted">${highlightSchemaText(typeLabel, q)}</span>`
    const hasChildMatch = q ? countSchemaValueMatches(val, q, depth) > 0 : false
    return `
      <details class="schema-nested"${hasChildMatch ? ' open' : ''}>
        <summary>${highlightSchemaText(typeLabel, q)} (${keys.filter(k => !k.startsWith('@')).length})</summary>
        <div class="schema-props">
          ${keys.map((k) => {
            const propMatch = q ? (matchesSchemaText(k, q) || countSchemaValueMatches(val[k], q, depth + 1) > 0) : false
            return `
              <div class="schema-prop${propMatch ? ' is-match' : ''}">
                <div class="schema-prop-key">${highlightSchemaText(k, q)}</div>
                <div class="schema-prop-val">${renderSchemaValue(val[k], depth + 1, q)}</div>
              </div>
            `
          }).join('')}
        </div>
      </details>
    `
  }
  return highlightSchemaText(String(val), q)
}

function formatFormatLabel(format) {
  if (format === 'json-ld') return 'JSON-LD'
  if (format === 'microdata') return 'Microdata'
  if (format === 'rdfa') return 'RDFa'
  return format
}

function renderSchemaResults(root, items) {
  const resultsEl = root.querySelector('#schema-results')
  const metaEl = root.querySelector('#schema-search-meta')
  const clearBtn = root.querySelector('#schema-search-clear')
  if (!resultsEl) return

  const q = parseSchemaQuery(schemaUi.query)
  if (clearBtn) clearBtn.hidden = !schemaUi.query

  const entries = items.map((item, idx) => {
    const v = validateSchemaItem(item)
    const matches = q ? countSchemaItemMatches(item, v, q) : 0
    return { item, idx, v, matches }
  })

  const visibleEntries = q ? entries.filter(e => e.matches > 0) : entries
  const totalMatches = q ? visibleEntries.reduce((acc, e) => acc + e.matches, 0) : 0

  if (metaEl) {
    if (q) {
      metaEl.hidden = false
      metaEl.textContent = visibleEntries.length === 0
        ? `No matches for "${q.raw}"`
        : `${visibleEntries.length} of ${items.length} schemas · ${totalMatches} ${totalMatches === 1 ? 'match' : 'matches'}`
    }
    else {
      metaEl.hidden = true
      metaEl.textContent = ''
    }
  }

  if (visibleEntries.length === 0) {
    resultsEl.innerHTML = emptyState(`No schema items match "${q ? q.raw : ''}".`, 'search')
    return
  }

  resultsEl.innerHTML = `
    <div class="stack-list">
      ${visibleEntries.map(({ item, idx, v, matches }) => {
        const typeTitle = (item.types && item.types.length ? item.types.join(' / ') : 'Unknown')
        const statusBadge = v.parseError
          ? badge('Parse error', 'err', 'alert-circle')
          : v.missingRequired.length > 0
            ? badge(`${v.missingRequired.length} missing`, 'err', 'alert-circle')
            : v.missingRecommended.length > 0
              ? badge(`${v.missingRecommended.length} recommended`, 'warn', 'alert-triangle')
              : badge('Valid', 'ok', 'check-circle')
        const toneClass = v.status === 'error' ? 'is-err' : v.status === 'warn' ? 'is-warn' : 'is-ok'
        const isOpen = q ? true : schemaUi.openCards.has(String(idx))
        const sourceOpen = schemaUi.openSources.has(String(idx))
        const sourceHtml = item.format === 'json-ld'
          ? (v.parseError ? escapeHtml(item.raw) : highlightJson(item.raw))
          : escapeHtml(item.raw)

        const propsHtml = v.filledKeys.length === 0
          ? '<div class="muted" style="font-size:12px">No filled properties</div>'
          : `
            <div class="schema-props">
              ${v.filledKeys.map((k) => {
                const propMatch = q ? (matchesSchemaText(k, q) || countSchemaValueMatches(item.data[k], q, 0) > 0) : false
                return `
                  <div class="schema-prop${propMatch ? ' is-match' : ''}">
                    <div class="schema-prop-key">${highlightSchemaText(k, q)}</div>
                    <div class="schema-prop-val">${renderSchemaValue(item.data[k], 0, q)}</div>
                  </div>
                `
              }).join('')}
            </div>
          `

        return `
          <div class="schema-card ${toneClass}${isOpen ? ' is-open' : ''}" data-schema-idx="${idx}">
            <button type="button" class="schema-head" data-schema-toggle="${idx}" aria-expanded="${isOpen}">
              <span class="schema-head-left">
                ${icon('chevron-right', 14, 'schema-chevron')}
                <span class="schema-type">${highlightSchemaText(typeTitle, q)}</span>
                ${badge(formatFormatLabel(item.format), 'outline')}
                ${statusBadge}
                ${q ? `<span class="schema-match-badge">${matches} ${matches === 1 ? 'match' : 'matches'}</span>` : ''}
              </span>
              <span class="card-hint">${v.filledKeys.length} fields</span>
            </button>
            <div class="schema-body">
              ${v.parseError
                ? `
                  <div class="schema-alert err">
                    ${icon('alert-circle', 14)}
                    <div class="schema-alert-body">
                      <div class="schema-alert-title">Invalid JSON-LD</div>
                      <div>${highlightSchemaText(v.parseError, q)}</div>
                    </div>
                  </div>
                `
                : ''}
              ${v.missingRequired.length > 0
                ? `
                  <div class="schema-alert err">
                    ${icon('alert-circle', 14)}
                    <div class="schema-alert-body">
                      <div class="schema-alert-title">Missing required</div>
                      <div class="badge-row">${v.missingRequired.map(f => badge(f, 'err')).join('')}</div>
                    </div>
                  </div>
                `
                : ''}
              ${v.missingRecommended.length > 0
                ? `
                  <details class="schema-rec-details"${q && v.missingRecommended.some(f => matchesSchemaText(f, q)) ? ' open' : ''}>
                    <summary>
                      ${icon('alert-triangle', 14)}
                      <span>Missing recommended (${v.missingRecommended.length})</span>
                      ${icon('chevron-right', 14, 'summary-chevron')}
                    </summary>
                    <div class="badge-row">${v.missingRecommended.map(f => badge(f, 'warn')).join('')}</div>
                  </details>
                `
                : ''}
              ${!v.parseError ? propsHtml : ''}
              <div class="schema-actions">
                <button type="button" class="btn btn-sm" data-schema-source="${idx}" aria-expanded="${sourceOpen}">${btnLabel('code', sourceOpen ? 'Hide source' : 'Source')}</button>
                ${item.data ? `<button type="button" class="btn btn-sm" data-schema-copy-json="${idx}">${btnLabel('copy', 'JSON')}</button>` : ''}
                ${item.data ? `<button type="button" class="btn btn-sm" data-schema-copy-script="${idx}">${btnLabel('copy', '<script>')}</button>` : ''}
              </div>
              <pre class="schema-source${sourceOpen ? ' is-open' : ''}" data-schema-source-box="${idx}">${sourceHtml}</pre>
            </div>
          </div>
        `
      }).join('')}
    </div>
  `

  resultsEl.querySelectorAll('[data-schema-toggle]').forEach((head) => {
    head.addEventListener('click', () => {
      const card = head.closest('.schema-card')
      if (!card) return
      const open = card.classList.toggle('is-open')
      head.setAttribute('aria-expanded', String(open))
      const idx = head.getAttribute('data-schema-toggle')
      if (open) schemaUi.openCards.add(idx)
      else schemaUi.openCards.delete(idx)
    })
  })

  resultsEl.querySelectorAll('[data-schema-source]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = btn.getAttribute('data-schema-source')
      const box = resultsEl.querySelector(`[data-schema-source-box="${idx}"]`)
      if (!box) return
      const open = box.classList.toggle('is-open')
      if (open) schemaUi.openSources.add(idx)
      else schemaUi.openSources.delete(idx)
      btn.innerHTML = btnLabel('code', open ? 'Hide source' : 'Source')
      btn.setAttribute('aria-expanded', String(open))
    })
  })

  resultsEl.querySelectorAll('[data-schema-copy-json]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.getAttribute('data-schema-copy-json'))
      const item = items[idx]
      if (!item?.data) return
      void copyWithFeedback(JSON.stringify(item.data, null, 2), btn)
    })
  })

  resultsEl.querySelectorAll('[data-schema-copy-script]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.getAttribute('data-schema-copy-script'))
      const item = items[idx]
      if (!item?.data) return
      void copyWithFeedback(formatSchemaAsScript(item.data), btn)
    })
  })
}

function renderSchema() {
  const root = document.getElementById('tab-schema')
  if (!pageData) {
    root.innerHTML = emptyState('No data. Open an http(s) page.')
    return
  }

  const schema = pageData.schema || { items: [], rawJsonLdBlocks: [] }
  const items = schema.items || []
  const summary = summarizeSchema(schema)
  const encodedUrl = encodeURIComponent(pageData.url)
  const richResultsUrl = `https://search.google.com/test/rich-results?url=${encodedUrl}`
  const validatorUrl = `https://validator.schema.org/#url=${encodedUrl}`

  if (schemaUi.url !== pageData.url) {
    schemaUi.url = pageData.url
    schemaUi.openCards.clear()
    schemaUi.openSources.clear()
    schemaUi.query = ''
    if (items.length === 1) schemaUi.openCards.add('0')
  }

  root.innerHTML = `
    <div class="grid cols-3">
      ${stat('Found', summary.total)}
      ${stat('Errors', summary.errors, summary.errors ? 'err' : '')}
      ${stat('Warnings', summary.warnings, summary.warnings ? 'warn' : '')}
    </div>
    <div class="schema-toolbar">
      ${items.length > 0 ? `<button type="button" class="btn btn-primary btn-sm" id="schema-copy-all">${btnLabel('copy', 'Copy all')}</button>` : ''}
      <a class="btn btn-sm" href="${escapeHtml(richResultsUrl)}" target="_blank" rel="noreferrer">${btnLabel('external', 'Rich Results Test')}</a>
      <a class="btn btn-sm" href="${escapeHtml(validatorUrl)}" target="_blank" rel="noreferrer">${btnLabel('external', 'Schema.org Validator')}</a>
    </div>
    ${items.length === 0
      ? emptyState('No structured data (JSON-LD, Microdata, RDFa) found on this page.', 'braces')
      : `
        <div class="schema-search">
          <div class="schema-search-box">
            ${icon('search', 14, 'schema-search-icon')}
            <input
              type="text"
              id="schema-search-input"
              class="schema-search-input"
              value="${escapeHtml(schemaUi.query)}"
              placeholder="Search type, key, or value (url, name, potentialAction…)"
              autocomplete="off"
              spellcheck="false"
              aria-label="Search schema and microdata"
            />
            <button
              type="button"
              id="schema-search-clear"
              class="schema-search-clear"
              title="Clear search"
              aria-label="Clear search"
              ${schemaUi.query ? '' : 'hidden'}
            >${icon('x', 13)}</button>
          </div>
          <div id="schema-search-meta" class="schema-search-meta" hidden></div>
        </div>
        <div id="schema-results"></div>
      `}
  `

  document.getElementById('schema-copy-all')?.addEventListener('click', (e) => {
    const allScript = buildAllSchemasScript(schema)
    if (allScript) void copyWithFeedback(allScript, e.currentTarget)
  })

  if (items.length > 0) {
    renderSchemaResults(root, items)

    const input = root.querySelector('#schema-search-input')
    const clearBtn = root.querySelector('#schema-search-clear')

    input?.addEventListener('input', () => {
      schemaUi.query = input.value
      renderSchemaResults(root, items)
    })

    input?.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && input.value) {
        e.preventDefault()
        input.value = ''
        schemaUi.query = ''
        renderSchemaResults(root, items)
      }
    })

    clearBtn?.addEventListener('click', () => {
      if (!input) return
      input.value = ''
      schemaUi.query = ''
      renderSchemaResults(root, items)
      input.focus()
    })
  }
}

function renderKeywords() {
  const root = document.getElementById('tab-keywords')
  const isMatched = appSync.status === 'matched' && Boolean(appSync.page)
  const checks = keywordChecks(pageData)

  const appAddForm = isMatched
    ? `
      <form id="kw-app-form" class="kw-app-add">
        <input id="kw-app-input" type="text" placeholder="Add keyword to SEO App…" autocomplete="off" />
        <button type="submit" id="kw-app-submit" class="btn btn-primary btn-sm">+ Add</button>
      </form>
    `
    : ''

  const localFormInner = `
    <div class="kw-form">
      <label class="section-title" for="kw-input">Local phrases (one per line)</label>
      <textarea id="kw-input" placeholder="buy headphones&#10;free shipping">${escapeHtml(keywords.join('\n'))}</textarea>
      <div class="kw-actions">
        <button type="button" class="btn btn-primary btn-sm" id="kw-save">${btnLabel('save', 'Save')}</button>
        <button type="button" class="btn btn-sm" id="kw-clear">${btnLabel('trash', 'Clear')}</button>
        <span class="muted">${keywords.length} phrases · stored locally</span>
      </div>
    </div>
  `

  const tableHtml = !pageData
    ? emptyState('Open a page to see Title / H1 / Body presence')
    : checks.length === 0
      ? emptyState(isMatched ? 'No keywords yet — add one above' : 'Add phrases above', 'tag')
      : `
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Keyword</th>
                <th>Title</th>
                <th>H1</th>
                <th>Body</th>
                ${isMatched ? '<th></th>' : ''}
              </tr>
            </thead>
            <tbody>
              ${checks.map(c => `
                <tr>
                  <td>
                    <div class="kw-cell">
                      <span>${escapeHtml(c.phrase)}</span>
                      ${isMatched ? `<span class="mini-pill${c.source === 'app' ? ' is-ok' : ''}">${c.source === 'app' ? 'App' : 'Local'}</span>` : ''}
                    </div>
                  </td>
                  <td>${c.inTitle ? badge('', 'ok', 'check') : '<span class="muted">—</span>'}</td>
                  <td>${c.inH1 ? badge('', 'ok', 'check') : '<span class="muted">—</span>'}</td>
                  <td>${c.inBody ? badge('', 'ok', 'check') : '<span class="muted">—</span>'}</td>
                  ${isMatched
                    ? `<td>${c.source === 'app' && c.id ? `<button type="button" class="kw-del" data-del-kw="${escapeHtml(c.id)}" title="Remove from SEO App">×</button>` : ''}</td>`
                    : ''}
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `

  root.innerHTML = isMatched
    ? `
      ${appAddForm}
      ${tableHtml}
      <details class="kw-local-details">
        <summary>Local phrases (${keywords.length})</summary>
        ${localFormInner}
      </details>
    `
    : `
      ${localFormInner}
      ${tableHtml}
    `

  root.querySelector('#kw-app-form')?.addEventListener('submit', async (event) => {
    event.preventDefault()
    const input = root.querySelector('#kw-app-input')
    const submit = root.querySelector('#kw-app-submit')
    const phrase = input?.value?.trim()
    if (!phrase || !appSync.page?.id) return
    submit.disabled = true
    try {
      await window.seoApi.addPageKeyword(appSync.page.id, phrase)
      input.value = ''
      await syncAppPage(pageData.url, { force: true })
      setStatus(`Added keyword "${phrase}"`, 'ok')
    }
    catch (err) {
      setStatus(`Error: ${err instanceof Error ? err.message : String(err)}`, 'error')
      submit.disabled = false
    }
  })

  root.querySelectorAll('[data-del-kw]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-del-kw')
      if (!id) return
      btn.disabled = true
      try {
        await window.seoApi.removePageKeyword(id)
        await syncAppPage(pageData.url, { force: true })
      }
      catch (err) {
        setStatus(`Error: ${err instanceof Error ? err.message : String(err)}`, 'error')
        btn.disabled = false
      }
    })
  })

  document.getElementById('kw-save')?.addEventListener('click', async () => {
    const raw = /** @type {HTMLTextAreaElement} */ (document.getElementById('kw-input')).value
    keywords = raw
      .split(/\r?\n/)
      .map(s => s.trim())
      .filter(Boolean)
    await chrome.storage.local.set({ [KEYWORDS_STORAGE]: keywords })
    renderAll()
    setStatus(`Saved ${keywords.length} phrases`, 'ok')
  })

  document.getElementById('kw-clear')?.addEventListener('click', async () => {
    keywords = []
    await chrome.storage.local.set({ [KEYWORDS_STORAGE]: [] })
    renderAll()
  })
}

function fmtNum(val) {
  if (val == null || Number.isNaN(Number(val))) return '—'
  return Number(val).toLocaleString()
}

function fmtPct(val) {
  if (val == null || Number.isNaN(Number(val))) return '—'
  const n = Number(val)
  const pct = n <= 1 ? n * 100 : n
  return `${pct.toFixed(1)}%`
}

function renderStats() {
  const root = document.getElementById('tab-stats')
  if (!root) return

  if (!window.seoApi?.isConnected()) {
    root.innerHTML = emptyState('Connect to SEO App in Settings to view GSC, GA, backlinks & quick actions.', 'bar-chart')
    return
  }

  if (appSync.status === 'loading') {
    root.innerHTML = emptyState('Syncing page with SEO App…', 'refresh')
    return
  }

  if (appSync.status !== 'matched' || !appSync.page) {
    root.innerHTML = emptyState('This page is not tracked in SEO App yet.', 'bar-chart')
    return
  }

  const page = appSync.page
  const cockpit = appSync.cockpit
  const search = cockpit?.search?.metrics
  const traffic = cockpit?.traffic?.metrics
  const backlinks = cockpit?.backlinks
  const textDoc = page.textDocument

  const gscHtml = appSync.cockpitStatus === 'loading'
    ? '<div class="muted">Loading metrics…</div>'
    : search
      ? `
        <div class="grid cols-2">
          ${stat('Clicks', fmtNum(search.clicks))}
          ${stat('Impressions', fmtNum(search.impressions))}
          ${stat('CTR', fmtPct(search.ctr))}
          ${stat('Avg position', search.position != null ? Number(search.position).toFixed(1) : '—')}
        </div>
      `
      : '<div class="muted">No GSC data for this page (28d)</div>'

  const gaHtml = appSync.cockpitStatus === 'loading'
    ? '<div class="muted">Loading metrics…</div>'
    : traffic
      ? `
        <div class="grid cols-2">
          ${stat('Sessions', fmtNum(traffic.sessions))}
          ${stat('Users', fmtNum(traffic.users ?? traffic.totalUsers ?? traffic.activeUsers))}
          ${stat('Pageviews', fmtNum(traffic.screenPageViews ?? traffic.pageviews))}
          ${stat('Engagement', fmtPct(traffic.engagementRate))}
        </div>
      `
      : '<div class="muted">No GA data for this page (28d)</div>'

  const blItems = Array.isArray(backlinks?.items) ? backlinks.items.slice(0, 5) : []
  const backlinksHtml = appSync.cockpitStatus === 'loading'
    ? '<div class="muted">Loading backlinks…</div>'
    : !backlinks || backlinks.total === 0
      ? '<div class="muted">No incoming backlinks</div>'
      : `
        <div class="stack-list">
          ${blItems.map(link => `
            <div class="stack-item">
              <a class="stack-url" href="${escapeHtml(link.donorUrl || link.url || '#')}" target="_blank" rel="noreferrer">${escapeHtml(link.donorUrl || link.url || '—')}</a>
              <div class="badge-row">
                ${link.status ? badge(link.status, link.status === 'active' || link.status === 'ok' ? 'ok' : 'warn') : ''}
                ${link.anchor ? badge(link.anchor, 'outline') : ''}
              </div>
            </div>
          `).join('')}
        </div>
      `

  const docHtml = textDoc
    ? `
      <div class="card stats-section">
        <div class="card-label-row">
          <div class="card-label">Linked document</div>
          ${textDoc.status ? `<span class="mini-pill">${escapeHtml(textDoc.status)}</span>` : ''}
        </div>
        <div class="card-value">${escapeHtml(textDoc.title)}</div>
        ${textDoc.driveUrl ? `<a class="stack-url" style="margin-top:4px;display:inline-block" href="${escapeHtml(textDoc.driveUrl)}" target="_blank" rel="noreferrer">Open in Google Drive ↗</a>` : ''}
      </div>
    `
    : ''

  root.innerHTML = `
    <div class="stats-actions">
      <button type="button" id="btn-stat-audit" class="btn btn-primary btn-sm" ${appSync.actionBusy ? 'disabled' : ''}>
        ${btnLabel('refresh', 'Run audit')}
      </button>
      <button type="button" id="btn-stat-sync-ref" class="btn btn-sm" ${appSync.actionBusy ? 'disabled' : ''}>
        ${btnLabel('check', 'Sync reference')}
      </button>
    </div>

    ${appSync.cockpitError ? `<div class="settings-alert" style="margin-bottom:10px">${icon('alert-circle', 14)}<span>${escapeHtml(appSync.cockpitError)}</span></div>` : ''}

    <div class="stats-section">
      <h2 class="section-title">Google Search Console (28d)</h2>
      ${gscHtml}
    </div>

    <div class="stats-section">
      <h2 class="section-title">Google Analytics (28d)</h2>
      ${gaHtml}
    </div>

    <div class="stats-section">
      <h2 class="section-title">Backlinks${backlinks ? ` (${backlinks.total})` : ''}</h2>
      ${backlinksHtml}
    </div>

    ${docHtml}
  `

  root.querySelector('#btn-stat-audit')?.addEventListener('click', async () => {
    if (appSync.actionBusy || !page.id) return
    appSync.actionBusy = true
    renderStats()
    try {
      await window.seoApi.auditSitePage(page.id)
      setStatus('Audit enqueued in SEO App', 'ok')
    }
    catch (err) {
      setStatus(`Error: ${err instanceof Error ? err.message : String(err)}`, 'error')
    }
    finally {
      appSync.actionBusy = false
      renderStats()
    }
  })

  root.querySelector('#btn-stat-sync-ref')?.addEventListener('click', async () => {
    if (appSync.actionBusy || !page.id) return
    appSync.actionBusy = true
    renderStats()
    try {
      await window.seoApi.syncSitePageReference(page.id)
      setStatus('Reference sync enqueued', 'ok')
    }
    catch (err) {
      setStatus(`Error: ${err instanceof Error ? err.message : String(err)}`, 'error')
    }
    finally {
      appSync.actionBusy = false
      renderStats()
    }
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
  renderSchema()
  renderKeywords()
  renderStats()
}

function setTab(id) {
  if (!TAB_IDS.includes(id) || !isTabVisible(id)) id = firstVisibleTab()
  activeTab = id
  document.querySelectorAll('.tab').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === id)
  })
  document.querySelectorAll('.panel').forEach((panel) => {
    panel.classList.toggle('active', panel.id === `tab-${id}`)
  })
  if (id === 'stats' && appSync.status === 'matched') {
    void loadCockpitIfNeeded()
  }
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
    setStatus('No active tab', 'error')
    return
  }
  if (!canScanUrl(tab.url)) {
    boundTabId = tab.id
    boundTabUrl = tab.url ?? null
    pageData = null
    renderAll()
    setStatus('Open a regular http(s) page (not chrome://)', 'error')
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
  setStatus('Refreshing…', 'busy')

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
    setStatus(`Updated · ${new Date(result.scannedAt).toLocaleTimeString()}`, 'ok')
    void syncAppPage(result.url, { force })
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
    setStatus(`Error: ${message}`, 'error')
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

/** @type {'ok' | 'offline' | null} */
let sessionHealth = null

function connectionState() {
  if (!window.seoApi.isConnected()) return 'local'
  return sessionHealth === 'offline' ? 'offline' : 'online'
}

function updateConnectionIndicator() {
  const state = connectionState()
  el.connDot?.classList.toggle('is-online', state === 'online')
  el.connDot?.classList.toggle('is-warn', state === 'offline')
  if (el.settings) {
    const auth = window.seoApi.getAuthState()
    const name = auth.user?.name || auth.user?.login || 'user'
    el.settings.title = state === 'online'
      ? `SEO App · ${name}`
      : state === 'offline'
        ? 'SEO App · server unreachable'
        : 'Connect to SEO App'
    el.settings.setAttribute('aria-label', el.settings.title)
  }
}

function setSettingsOpen(open) {
  settingsOpen = open
  authError = ''
  el.liveView.hidden = open
  el.settingsView.hidden = !open
  el.settings?.setAttribute('aria-pressed', String(open))
  if (open) renderSettingsView()
}

function settingsAlert(text, tone = 'error') {
  if (!text) return ''
  return `
    <div class="settings-alert${tone === 'warn' ? ' is-warn' : ''}" role="alert">
      ${icon('alert-circle', 14)}<span>${escapeHtml(text)}</span>
    </div>
  `
}

function renderConnectedCard(auth, state) {
  const name = auth.user?.name || auth.user?.login || 'User'
  const badge = state === 'offline'
    ? '<span class="settings-badge is-warn">Unreachable</span>'
    : '<span class="settings-badge is-online">Connected</span>'
  return `
    <div class="settings-card">
      <div class="settings-account">
        <span class="settings-avatar">${escapeHtml(name.slice(0, 1))}</span>
        <div class="settings-account-info">
          <span class="settings-account-name">${escapeHtml(name)}</span>
          <span class="settings-account-sub">${escapeHtml(auth.user?.login || '')}</span>
        </div>
        ${badge}
      </div>
      <div class="settings-rows">
        <div class="settings-row"><span>Server</span><span class="mono">${escapeHtml(auth.baseUrl)}</span></div>
        <div class="settings-row"><span>Permissions</span><span>${auth.user?.permissions?.length ?? 0}</span></div>
      </div>
      ${state === 'offline' ? settingsAlert('Server is not responding. Live audit keeps working locally.', 'warn') : ''}
      ${settingsAlert(authError)}
      <div class="settings-actions">
        <button type="button" id="btn-auth-check" class="settings-btn" ${authBusy ? 'disabled' : ''}>
          ${icon('refresh', 14)}<span>Check</span>
        </button>
        <button type="button" id="btn-auth-logout" class="settings-btn" ${authBusy ? 'disabled' : ''}>
          ${icon('log-out', 14)}<span>Disconnect</span>
        </button>
      </div>
    </div>
  `
}

function renderLoginCard(auth) {
  return `
    <form id="auth-login-form" class="settings-card settings-form" novalidate>
      <div class="settings-field">
        <label for="auth-url">Server URL</label>
        <input id="auth-url" class="settings-input mono" type="url" required spellcheck="false"
          placeholder="${escapeHtml(window.seoApi.DEFAULT_BASE_URL)}" value="${escapeHtml(auth.baseUrl)}" />
        <span class="settings-hint">Backend API address, not the web app (e.g. port 3001)</span>
      </div>
      <div class="settings-field">
        <label for="auth-login">Login</label>
        <input id="auth-login" class="settings-input" type="text" required autocomplete="username" value="${escapeHtml(auth.user?.login || '')}" />
      </div>
      <div class="settings-field">
        <label for="auth-pass">Password</label>
        <input id="auth-pass" class="settings-input" type="password" required autocomplete="current-password" />
      </div>
      ${settingsAlert(authError)}
      <button type="submit" id="btn-auth-submit" class="settings-btn is-primary">
        ${icon('plug', 14)}<span>Connect</span>
      </button>
    </form>
  `
}

function renderSectionsSettingsCard() {
  const allShown = visibleTabs.length === TAB_IDS.length
  return `
    <div class="settings-card">
      <div class="settings-card-head">
        <div>
          <div class="settings-card-title">Sections</div>
          <div class="settings-hint" id="sections-hint">Choose which sections appear in the panel. Changes apply immediately.</div>
        </div>
        <button type="button" id="btn-sections-all" class="settings-btn settings-btn-mini" ${allShown ? 'disabled' : ''}>Show all</button>
      </div>
      <div class="settings-toggles">
        ${TAB_IDS.map(id => `
          <label class="settings-toggle-row">
            <span class="settings-toggle-label">${icon(TAB_ICONS[id], 14)}<span>${escapeHtml(TAB_LABELS[id])}</span></span>
            <input type="checkbox" data-visible-tab="${id}" ${visibleTabs.includes(id) ? 'checked' : ''} aria-label="Show ${escapeHtml(TAB_LABELS[id])} section" />
          </label>
        `).join('')}
      </div>
      <div class="settings-hint" id="sections-count">${visibleTabs.length} of ${TAB_IDS.length} shown</div>
    </div>
  `
}

function updateSectionsSettingsMeta({ blocked = false } = {}) {
  const count = el.settingsView?.querySelector('#sections-count')
  if (count) count.textContent = `${visibleTabs.length} of ${TAB_IDS.length} shown`
  const showAll = el.settingsView?.querySelector('#btn-sections-all')
  if (showAll) showAll.disabled = visibleTabs.length === TAB_IDS.length
  const hint = el.settingsView?.querySelector('#sections-hint')
  if (hint) {
    hint.textContent = blocked
      ? 'At least one section must stay enabled.'
      : 'Choose which sections appear in the panel. Changes apply immediately.'
    hint.classList.toggle('is-warn', blocked)
  }
}

async function applyVisibleTabsSelection(next) {
  visibleTabs = next
  await saveVisibleTabs()
  applyVisibleTabs()
  if (!visibleTabs.includes(activeTab)) setTab(firstVisibleTab())
  updateSectionsSettingsMeta()
}

function bindSectionsSettings() {
  el.settingsView.querySelectorAll('[data-visible-tab]').forEach((checkbox) => {
    checkbox.addEventListener('change', async () => {
      const id = checkbox.getAttribute('data-visible-tab')
      const next = TAB_IDS.filter((tabId) => {
        if (tabId === id) return checkbox.checked
        return visibleTabs.includes(tabId)
      })
      if (next.length === 0) {
        checkbox.checked = true
        updateSectionsSettingsMeta({ blocked: true })
        return
      }
      await applyVisibleTabsSelection(next)
    })
  })

  el.settingsView.querySelector('#btn-sections-all')?.addEventListener('click', async () => {
    await applyVisibleTabsSelection([...TAB_IDS])
    el.settingsView.querySelectorAll('[data-visible-tab]').forEach((checkbox) => {
      checkbox.checked = true
    })
  })
}

function renderSettingsView() {
  if (!el.settingsView || !settingsOpen) return
  const auth = window.seoApi.getAuthState()
  const state = connectionState()

  el.settingsView.innerHTML = `
    <div class="settings-nav">
      <button type="button" id="btn-settings-back" class="btn-icon" title="Back" aria-label="Back">${icon('arrow-left')}</button>
      <h2>SEO App connection</h2>
    </div>
    <p class="settings-lead">${state === 'local'
      ? 'Sign in to pull project data for the open page. Without it the panel works locally.'
      : 'Page data from SEO App is matched to the open tab automatically.'}</p>
    ${state === 'local' ? renderLoginCard(auth) : renderConnectedCard(auth, state)}
    ${renderSectionsSettingsCard()}
  `

  bindSectionsSettings()

  el.settingsView.querySelector('#btn-settings-back')?.addEventListener('click', () => setSettingsOpen(false))

  el.settingsView.querySelector('#btn-auth-logout')?.addEventListener('click', async () => {
    await window.seoApi.logout()
    sessionHealth = null
    authError = ''
    resetAppSync()
    updateConnectionIndicator()
    renderSettingsView()
    renderOverview()
    renderMeta()
  })

  el.settingsView.querySelector('#btn-auth-check')?.addEventListener('click', async () => {
    authBusy = true
    renderSettingsView()
    await checkSession()
    authBusy = false
    renderSettingsView()
  })

  const form = el.settingsView.querySelector('#auth-login-form')
  form?.addEventListener('submit', async (event) => {
    event.preventDefault()
    const submit = form.querySelector('#btn-auth-submit')
    const alertBox = form.querySelector('.settings-alert')
    alertBox?.remove()
    submit.disabled = true
    submit.innerHTML = `${icon('refresh', 14, 'spin')}<span>Connecting…</span>`
    try {
      await window.seoApi.login(
        form.querySelector('#auth-url').value,
        form.querySelector('#auth-login').value,
        form.querySelector('#auth-pass').value,
      )
      sessionHealth = 'ok'
      authError = ''
      updateConnectionIndicator()
      renderSettingsView()
      if (pageData?.url) {
        void syncAppPage(pageData.url, { force: true })
      }
    }
    catch (err) {
      authError = err instanceof Error ? err.message : String(err)
      submit.disabled = false
      submit.innerHTML = `${icon('plug', 14)}<span>Connect</span>`
      submit.insertAdjacentHTML('beforebegin', settingsAlert(authError))
    }
  })
}

async function checkSession() {
  const result = await window.seoApi.verifySession()
  sessionHealth = result === 'ok' ? 'ok' : result === 'offline' ? 'offline' : null
  updateConnectionIndicator()
}

el.settings?.addEventListener('click', () => {
  setSettingsOpen(!settingsOpen)
})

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
  const stored = await chrome.storage.local.get([KEYWORDS_STORAGE, THEME_STORAGE, TABS_STORAGE])
  keywords = Array.isArray(stored[KEYWORDS_STORAGE]) ? stored[KEYWORDS_STORAGE] : []
  visibleTabs = normalizeVisibleTabs(stored[TABS_STORAGE])
  const savedTheme = stored[THEME_STORAGE]
  themePref = savedTheme === 'light' || savedTheme === 'dark' || savedTheme === 'system'
    ? savedTheme
    : 'system'
  await window.seoApi.loadAuth()
  mountIcons()
  applyTheme()
  applyVisibleTabs()
  updateConnectionIndicator()
  setTab('overview')
  renderAll()
  scheduleScanActiveTab('manual')
  if (window.seoApi.isConnected()) {
    void checkSession().then(renderSettingsView)
  }
}

void init()
