/**
 * Convert a Markdown string into Google Docs batchUpdate requests
 * for a specific tab (or the first tab when tabId is omitted).
 *
 * Supports: ATX headings, paragraphs, ul/ol, bold/italic, links, fenced code.
 */

export type DocsRequest = Record<string, unknown>

type InlineRun = {
  text: string
  bold?: boolean
  italic?: boolean
  link?: string
}

type Block =
  | { kind: 'heading'; level: 1 | 2 | 3 | 4 | 5 | 6; runs: InlineRun[] }
  | { kind: 'paragraph'; runs: InlineRun[] }
  | { kind: 'bullet'; runs: InlineRun[] }
  | { kind: 'numbered'; runs: InlineRun[] }
  | { kind: 'code'; text: string }
  | { kind: 'quote'; runs: InlineRun[] }

const HEADING_STYLE = {
  1: 'HEADING_1',
  2: 'HEADING_2',
  3: 'HEADING_3',
  4: 'HEADING_4',
  5: 'HEADING_5',
  6: 'HEADING_6',
} as const

function parseInline(input: string): InlineRun[] {
  const runs: InlineRun[] = []
  const re = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g
  let last = 0
  let m: RegExpExecArray | null
  while ((m = re.exec(input)) != null) {
    if (m.index > last) {
      runs.push({ text: input.slice(last, m.index) })
    }
    const token = m[0]!
    if (token.startsWith('**')) {
      runs.push({ text: token.slice(2, -2), bold: true })
    }
    else if (token.startsWith('*')) {
      runs.push({ text: token.slice(1, -1), italic: true })
    }
    else if (token.startsWith('`')) {
      runs.push({ text: token.slice(1, -1) })
    }
    else {
      const linkMatch = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token)
      if (linkMatch) {
        runs.push({ text: linkMatch[1]!, link: linkMatch[2]! })
      }
      else {
        runs.push({ text: token })
      }
    }
    last = m.index + token.length
  }
  if (last < input.length) runs.push({ text: input.slice(last) })
  if (runs.length === 0) runs.push({ text: '' })
  return runs
}

function runsText(runs: InlineRun[]): string {
  return runs.map(r => r.text).join('')
}

export function parseMarkdownBlocks(markdown: string): Block[] {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n')
  const blocks: Block[] = []
  let i = 0
  let inCode = false
  let codeBuf: string[] = []

  while (i < lines.length) {
    const line = lines[i]!

    if (line.trim().startsWith('```')) {
      if (inCode) {
        blocks.push({ kind: 'code', text: codeBuf.join('\n') })
        codeBuf = []
        inCode = false
      }
      else {
        inCode = true
        codeBuf = []
      }
      i += 1
      continue
    }

    if (inCode) {
      codeBuf.push(line)
      i += 1
      continue
    }

    if (!line.trim()) {
      i += 1
      continue
    }

    const heading = /^(#{1,6})\s+(.*)$/.exec(line)
    if (heading) {
      const level = Math.min(6, heading[1]!.length) as 1 | 2 | 3 | 4 | 5 | 6
      blocks.push({ kind: 'heading', level, runs: parseInline(heading[2]!.trim()) })
      i += 1
      continue
    }

    const ul = /^[-*+]\s+(.*)$/.exec(line)
    if (ul) {
      blocks.push({ kind: 'bullet', runs: parseInline(ul[1]!.trim()) })
      i += 1
      continue
    }

    const ol = /^\d+[.)]\s+(.*)$/.exec(line)
    if (ol) {
      blocks.push({ kind: 'numbered', runs: parseInline(ol[1]!.trim()) })
      i += 1
      continue
    }

    const quote = /^>\s?(.*)$/.exec(line)
    if (quote) {
      blocks.push({ kind: 'quote', runs: parseInline(quote[1]!.trim()) })
      i += 1
      continue
    }

    // Merge consecutive paragraph lines
    const paraLines = [line]
    i += 1
    while (i < lines.length) {
      const next = lines[i]!
      if (!next.trim()) break
      if (/^(#{1,6})\s+/.test(next)) break
      if (/^[-*+]\s+/.test(next)) break
      if (/^\d+[.)]\s+/.test(next)) break
      if (/^>\s?/.test(next)) break
      if (next.trim().startsWith('```')) break
      paraLines.push(next)
      i += 1
    }
    blocks.push({ kind: 'paragraph', runs: parseInline(paraLines.join(' ').trim()) })
  }

  if (inCode && codeBuf.length) {
    blocks.push({ kind: 'code', text: codeBuf.join('\n') })
  }

  return blocks
}

function loc(tabId: string | undefined, index: number) {
  return tabId ? { tabId, index } : { index }
}

function range(tabId: string | undefined, startIndex: number, endIndex: number) {
  return tabId ? { tabId, startIndex, endIndex } : { startIndex, endIndex }
}

/**
 * Build Docs API requests that clear a tab/body and write formatted markdown.
 * `startIndex` is usually 1 (Docs body start).
 */
export function markdownToDocsOverwriteRequests(input: {
  markdown: string
  tabId?: string
  endIndex: number
  startIndex?: number
}): DocsRequest[] {
  const startIndex = input.startIndex ?? 1
  const tabId = input.tabId
  const blocks = parseMarkdownBlocks(input.markdown.trim() ? input.markdown : '—')
  const requests: DocsRequest[] = []

  if (input.endIndex > startIndex + 1) {
    requests.push({
      deleteContentRange: {
        range: range(tabId, startIndex, input.endIndex - 1),
      },
    })
  }

  // Insert in reverse so final order matches `blocks`.
  for (let i = blocks.length - 1; i >= 0; i -= 1) {
    const block = blocks[i]!
    const text = (block.kind === 'code' ? block.text : runsText(block.runs)) + '\n'
    requests.push({
      insertText: {
        location: loc(tabId, startIndex),
        text,
      },
    })
  }

  // Style using final indices (after all inserts).
  let cursor = startIndex
  for (const block of blocks) {
    const plain = block.kind === 'code' ? block.text : runsText(block.runs)
    const end = cursor + plain.length + 1 // include trailing \n

    if (block.kind === 'heading') {
      requests.push({
        updateParagraphStyle: {
          range: range(tabId, cursor, end),
          paragraphStyle: { namedStyleType: HEADING_STYLE[block.level] },
          fields: 'namedStyleType',
        },
      })
    }
    else if (block.kind === 'bullet') {
      requests.push({
        createParagraphBullets: {
          range: range(tabId, cursor, end),
          bulletPreset: 'BULLET_DISC_CIRCLE_SQUARE',
        },
      })
    }
    else if (block.kind === 'numbered') {
      requests.push({
        createParagraphBullets: {
          range: range(tabId, cursor, end),
          bulletPreset: 'NUMBERED_DECIMAL_ALPHA_ROMAN',
        },
      })
    }
    else if (block.kind === 'quote') {
      requests.push({
        updateParagraphStyle: {
          range: range(tabId, cursor, end),
          paragraphStyle: { indentStart: { magnitude: 36, unit: 'PT' }, italic: true },
          fields: 'indentStart',
        },
      })
    }
    else if (block.kind === 'code') {
      requests.push({
        updateTextStyle: {
          range: range(tabId, cursor, Math.max(cursor, end - 1)),
          textStyle: {
            weightedFontFamily: { fontFamily: 'Courier New' },
            fontSize: { magnitude: 10, unit: 'PT' },
          },
          fields: 'weightedFontFamily,fontSize',
        },
      })
    }

    if (block.kind !== 'code') {
      let runAt = cursor
      for (const run of block.runs) {
        const runEnd = runAt + run.text.length
        if (run.text && (run.bold || run.italic || run.link)) {
          const textStyle: Record<string, unknown> = {}
          const fields: string[] = []
          if (run.bold) {
            textStyle.bold = true
            fields.push('bold')
          }
          if (run.italic) {
            textStyle.italic = true
            fields.push('italic')
          }
          if (run.link) {
            textStyle.link = { url: run.link }
            fields.push('link')
          }
          requests.push({
            updateTextStyle: {
              range: range(tabId, runAt, runEnd),
              textStyle,
              fields: fields.join(','),
            },
          })
        }
        runAt = runEnd
      }
    }

    cursor = end
  }

  return requests
}
