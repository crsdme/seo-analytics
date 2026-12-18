# SEO App — Page Live (browser extension)

Chrome/Edge MV3 side panel that mirrors the **live half** of `/site-pages/:id` without talking to the SEO App API.

## What it shows

| Tab | Live data |
|-----|-----------|
| **Overview** | Health chips, title/H1, link & image counts, keyword presence preview |
| **Meta** | Title, description (+ lengths), H1, robots, canonical, hreflang |
| **Images** | total / withAlt / withoutAlt + table |
| **Links** | internal/external/dofollow/nofollow/duplicate + table |
| **Headings** | H1–H6 counts + outline |
| **Content** | Body text excerpt |
| **Schema** | JSON-LD / Microdata / RDFa: missing required & recommended fields, inline source, copy JSON / `<script>` / all |
| **Keywords** | Local phrase list (chrome.storage) + Title / H1 / Body checks |

Not included (needs app API later): GSC, GA, backlinks CRM, Drive docs, reference expected/match, goals, audit history, page groups.

## Install (Chrome / Edge)

1. Open `chrome://extensions` (or `edge://extensions`)
2. Enable **Developer mode**
3. **Load unpacked** → select this folder: `integrations/browser-extension`
4. Open any `http(s)` page → click the extension icon → side panel opens (auto-refreshes on tab/URL change; ↻ for manual refresh)

Keywords are stored locally in the extension; they are not synced to the app yet.

Sections shown in the tab bar can be customized in settings (gear button) — untick the ones you don't need. The choice is stored locally (`chrome.storage`) and applies immediately; at least one section always stays enabled.

## Files

- `manifest.json` — MV3 + side panel
- `background.js` — open panel on action click
- `parse.js` — DOM parser (same idea as worker `parse-page-audit`), incl. structured data
- `schema.js` — structured data rules (required / recommended per type), JSON highlight, copy helpers
- `icons.js` — inline Lucide SVG icons
- `sidepanel.*` — UI
