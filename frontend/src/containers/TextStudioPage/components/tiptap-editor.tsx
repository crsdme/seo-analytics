import { Bold as BoldMark } from '@tiptap/extension-bold'
import Image from '@tiptap/extension-image'
import Link from '@tiptap/extension-link'
import Placeholder from '@tiptap/extension-placeholder'
import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import {
  Bold,
  Code2,
  Hash,
  Heading1,
  Heading2,
  Heading3,
  ImageIcon,
  Italic,
  Link2,
  List,
  ListOrdered,
  Quote,
  Redo2,
  Settings2,
  Type,
  Undo2,
} from 'lucide-react'
import { marked } from 'marked'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import TurndownService from 'turndown'

import { SelectMenu } from '@/components'
import { Button } from '@/components/ui'
import type { TextEditorPrefs } from '@seo/shared'

const turndown = new TurndownService({ headingStyle: 'atx', codeBlockStyle: 'fenced' })

/** TipTap default treats font-weight 500–600 as bold — most UI/Word pastes then become <strong>. */
function isTrulyBoldWeight(value: string): boolean {
  const v = value.trim().toLowerCase()
  if (v === 'bold' || v === 'bolder') return true
  const n = Number.parseInt(v, 10)
  return Number.isFinite(n) && n >= 700
}

/**
 * Strip clipboard noise that forces bold (Google Docs <b style="font-weight:normal">,
 * Word/UI spans with font-weight 500/600, etc.).
 */
function sanitizePastedHtml(html: string): string {
  if (typeof DOMParser === 'undefined') return html
  try {
    const doc = new DOMParser().parseFromString(html, 'text/html')
    doc.querySelectorAll('b, strong, span').forEach((el) => {
      const style = (el as HTMLElement).style
      const weight = style.fontWeight || el.getAttribute('style')?.match(/font-weight:\s*([^;]+)/i)?.[1]
      if (!weight) return
      if (!isTrulyBoldWeight(weight)) {
        style.removeProperty('font-weight')
        if (el.tagName === 'B' || el.tagName === 'STRONG') {
          el.replaceWith(...Array.from(el.childNodes))
        }
      }
    })
    // Google Docs / Office wrap fragments in <b style="font-weight:normal">
    doc.querySelectorAll('b').forEach((el) => {
      const weight = (el as HTMLElement).style.fontWeight
      if (weight === 'normal' || weight === '400') {
        el.replaceWith(...Array.from(el.childNodes))
      }
    })
    return doc.body.innerHTML
  }
  catch {
    return html
  }
}

const EditorBold = BoldMark.extend({
  parseHTML() {
    return [
      { tag: 'strong' },
      {
        tag: 'b',
        getAttrs: node => (node as HTMLElement).style.fontWeight !== 'normal' && null,
      },
      {
        style: 'font-weight=400',
        clearMark: mark => mark.type.name === this.name,
      },
      {
        style: 'font-weight',
        getAttrs: value => isTrulyBoldWeight(String(value)) && null,
      },
    ]
  },
})

export type EditorMode = 'visual' | 'md' | 'html'
export type ContentPane = 'tz' | 'text'

type Props = {
  markdown: string
  onChange: (markdown: string) => void
  prefs: TextEditorPrefs
  onPrefsChange: (prefs: TextEditorPrefs) => void
  placeholder?: string
}

function mdToHtml(md: string): string {
  return marked.parse(md || '', { async: false }) as string
}

function htmlToMd(html: string): string {
  return turndown.turndown(html || '')
}

const VOID_HTML_TAGS = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input',
  'link', 'meta', 'param', 'source', 'track', 'wbr',
])

/** TipTap/marked emit compact HTML — indent for the HTML source pane / export. */
export function formatHtml(html: string, indent = '  '): string {
  if (!html.trim()) return ''
  if (typeof DOMParser === 'undefined') return html
  try {
    const doc = new DOMParser().parseFromString(`<div id="__fmt">${html}</div>`, 'text/html')
    const root = doc.getElementById('__fmt')
    if (!root) return html

    const serialize = (node: Node, depth: number): string => {
      if (node.nodeType === Node.TEXT_NODE) {
        const text = (node.textContent ?? '').replace(/\s+/g, ' ').trim()
        if (!text) return ''
        return `${indent.repeat(depth)}${text}\n`
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return ''

      const el = node as Element
      const tag = el.tagName.toLowerCase()
      const attrs = [...el.attributes]
        .map(a => ` ${a.name}="${a.value.replace(/"/g, '&quot;')}"`)
        .join('')
      const pad = indent.repeat(depth)

      if (VOID_HTML_TAGS.has(tag)) {
        return `${pad}<${tag}${attrs}>\n`
      }

      const children = [...el.childNodes]
      const hasElementChild = children.some(c => c.nodeType === Node.ELEMENT_NODE)
      if (!hasElementChild) {
        const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim()
        return `${pad}<${tag}${attrs}>${text}</${tag}>\n`
      }

      let out = `${pad}<${tag}${attrs}>\n`
      for (const child of children) out += serialize(child, depth + 1)
      out += `${pad}</${tag}>\n`
      return out
    }

    return [...root.childNodes].map(n => serialize(n, 0)).join('').trimEnd()
  }
  catch {
    return html
  }
}

const widthMap = {
  narrow: '720px',
  comfortable: '960px',
  wide: '1200px',
} as const

export function TiptapEditor({ markdown, onChange, prefs, onPrefsChange, placeholder }: Props) {
  const { t } = useTranslation()
  const [mode, setMode] = useState<EditorMode>('visual')
  const [source, setSource] = useState(markdown)
  const [showPrefs, setShowPrefs] = useState(false)

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ bold: false }),
      EditorBold,
      Link.configure({ openOnClick: false }),
      Image,
      Placeholder.configure({ placeholder: placeholder || 'Start writing…' }),
    ],
    content: mdToHtml(markdown),
    editorProps: {
      transformPastedHTML: sanitizePastedHtml,
    },
    onUpdate: ({ editor: ed }) => {
      const html = ed.getHTML()
      const md = htmlToMd(html)
      onChange(md)
      if (mode === 'visual') setSource(md)
    },
  })

  useEffect(() => {
    if (!editor) return
    if (mode !== 'visual') return
    const current = htmlToMd(editor.getHTML())
    if (current.trim() === markdown.trim()) return
    editor.commands.setContent(mdToHtml(markdown), { emitUpdate: false })
    setSource(markdown)
  }, [markdown, editor, mode])

  const style = useMemo(
    () =>
      ({
        '--co-editor-max-width': widthMap[prefs.width],
        '--co-editor-font-size': `${prefs.fontSize}px`,
        '--co-editor-line-height': String(prefs.lineHeight),
      }) as React.CSSProperties,
    [prefs],
  )

  function switchMode(next: EditorMode) {
    if (!editor) return
    if (mode === 'visual' && next !== 'visual') {
      setSource(next === 'md' ? htmlToMd(editor.getHTML()) : formatHtml(editor.getHTML()))
    }
    if (mode !== 'visual' && next === 'visual') {
      const html = mode === 'md' ? mdToHtml(source) : source
      editor.commands.setContent(html, { emitUpdate: false })
      onChange(htmlToMd(editor.getHTML()))
    }
    if (mode !== 'visual' && next !== 'visual' && mode !== next) {
      if (mode === 'md' && next === 'html') setSource(formatHtml(mdToHtml(source)))
      if (mode === 'html' && next === 'md') setSource(htmlToMd(source))
    }
    setMode(next)
  }

  function applySource() {
    if (!editor) return
    if (mode === 'md') {
      editor.commands.setContent(mdToHtml(source), { emitUpdate: false })
      onChange(source)
    }
    else if (mode === 'html') {
      editor.commands.setContent(source, { emitUpdate: false })
      onChange(htmlToMd(source))
    }
  }

  return (
    <div className="relative flex h-full min-h-0 flex-col bg-background" style={style}>
      <div className="min-h-0 flex-1 overflow-auto">
        {mode === 'visual' ? (
          <div
            className="content-optimizer-editor-canvas mx-auto w-full px-4 py-8 sm:px-8"
            style={{ maxWidth: 'var(--co-editor-max-width)' }}
          >
            <EditorContent
              editor={editor}
              className={[
                'max-w-none min-h-[480px] outline-none',
                '[&_.ProseMirror]:min-h-[480px] [&_.ProseMirror]:outline-none',
                '[&_.ProseMirror]:text-[length:var(--co-editor-font-size)]',
                '[&_.ProseMirror]:leading-[var(--co-editor-line-height)]',
                '[&_.ProseMirror_p]:my-3',
                '[&_.ProseMirror_h1]:mt-8 [&_.ProseMirror_h1]:mb-3 [&_.ProseMirror_h1]:text-[1.85em] [&_.ProseMirror_h1]:font-bold [&_.ProseMirror_h1]:leading-tight',
                '[&_.ProseMirror_h2]:mt-7 [&_.ProseMirror_h2]:mb-2.5 [&_.ProseMirror_h2]:text-[1.45em] [&_.ProseMirror_h2]:font-semibold [&_.ProseMirror_h2]:leading-snug',
                '[&_.ProseMirror_h3]:mt-6 [&_.ProseMirror_h3]:mb-2 [&_.ProseMirror_h3]:text-[1.2em] [&_.ProseMirror_h3]:font-semibold [&_.ProseMirror_h3]:leading-snug',
                '[&_.ProseMirror_h4]:mt-5 [&_.ProseMirror_h4]:mb-1.5 [&_.ProseMirror_h4]:text-[1.05em] [&_.ProseMirror_h4]:font-semibold',
                '[&_.ProseMirror_h5]:mt-4 [&_.ProseMirror_h5]:mb-1 [&_.ProseMirror_h5]:text-[1em] [&_.ProseMirror_h5]:font-semibold',
                '[&_.ProseMirror_h6]:mt-4 [&_.ProseMirror_h6]:mb-1 [&_.ProseMirror_h6]:text-[0.95em] [&_.ProseMirror_h6]:font-medium [&_.ProseMirror_h6]:text-muted-foreground',
                '[&_.ProseMirror_ul]:my-3 [&_.ProseMirror_ul]:list-disc [&_.ProseMirror_ul]:pl-6',
                '[&_.ProseMirror_ol]:my-3 [&_.ProseMirror_ol]:list-decimal [&_.ProseMirror_ol]:pl-6',
                '[&_.ProseMirror_blockquote]:my-4 [&_.ProseMirror_blockquote]:border-l-2 [&_.ProseMirror_blockquote]:border-border [&_.ProseMirror_blockquote]:pl-4 [&_.ProseMirror_blockquote]:italic [&_.ProseMirror_blockquote]:text-muted-foreground',
                '[&_.ProseMirror_img]:my-4 [&_.ProseMirror_img]:max-w-full [&_.ProseMirror_img]:rounded',
                '[&_.ProseMirror_a]:text-primary [&_.ProseMirror_a]:underline',
                '[&_.ProseMirror_code]:rounded [&_.ProseMirror_code]:bg-muted [&_.ProseMirror_code]:px-1 [&_.ProseMirror_code]:py-0.5 [&_.ProseMirror_code]:font-mono [&_.ProseMirror_code]:text-[0.9em]',
                '[&_.ProseMirror_pre]:my-4 [&_.ProseMirror_pre]:overflow-x-auto [&_.ProseMirror_pre]:rounded [&_.ProseMirror_pre]:bg-muted [&_.ProseMirror_pre]:p-3',
                '[&_.ProseMirror_pre_code]:bg-transparent [&_.ProseMirror_pre_code]:p-0',
              ].join(' ')}
            />
          </div>
        ) : (
          <textarea
            className="mx-auto block min-h-[480px] w-full max-w-[var(--co-editor-max-width)] resize-none bg-transparent px-4 py-8 font-mono text-sm outline-none sm:px-8"
            value={source}
            onChange={e => setSource(e.target.value)}
            onBlur={applySource}
          />
        )}
      </div>

      <div className="pointer-events-none absolute bottom-4 left-0 right-0 z-40 overflow-x-auto">
        <div className="pointer-events-auto mx-auto flex w-max min-w-full justify-center px-2 sm:max-w-3xl">
          <div className="inline-flex items-center gap-0.5 rounded border border-border/50 bg-card/80 px-2 py-1.5 shadow-lg backdrop-blur-md">
            <div className="mr-1 inline-flex rounded-sm bg-muted/60 p-0.5">
              {(
                [
                  ['visual', Type, 'page.textStudio.editor.visual'],
                  ['md', Hash, 'page.textStudio.editor.md'],
                  ['html', Code2, 'page.textStudio.editor.html'],
                ] as const
              ).map(([id, Icon, labelKey]) => (
                <button
                  key={id}
                  type="button"
                  className={`inline-flex items-center gap-1 rounded-sm px-2.5 py-1 text-xs font-medium ${
                    mode === id ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground'
                  }`}
                  onClick={() => switchMode(id)}
                >
                  <Icon className="h-3 w-3" />
                  {t(labelKey)}
                </button>
              ))}
            </div>

            <Button
              variant="ghost"
              size="icon-sm"
              type="button"
              onClick={() => setShowPrefs(v => !v)}
              title={t('page.textStudio.editor.displaySettings')}
            >
              <Settings2 className="h-4 w-4" />
            </Button>

            {mode === 'visual' && editor && (
              <>
                <div className="mx-1 h-5 w-px bg-border" />
                <Button
                  variant="ghost"
                  size="icon-sm"
                  type="button"
                  title="H1"
                  onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
                  className={editor.isActive('heading', { level: 1 }) ? 'bg-muted' : undefined}
                >
                  <Heading1 className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  type="button"
                  title="H2"
                  onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
                  className={editor.isActive('heading', { level: 2 }) ? 'bg-muted' : undefined}
                >
                  <Heading2 className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  type="button"
                  title="H3"
                  onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
                  className={editor.isActive('heading', { level: 3 }) ? 'bg-muted' : undefined}
                >
                  <Heading3 className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  type="button"
                  onClick={() => editor.chain().focus().toggleBold().run()}
                  className={editor.isActive('bold') ? 'bg-muted' : undefined}
                >
                  <Bold className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  type="button"
                  onClick={() => editor.chain().focus().toggleItalic().run()}
                >
                  <Italic className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  type="button"
                  onClick={() => editor.chain().focus().toggleBulletList().run()}
                >
                  <List className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  type="button"
                  onClick={() => editor.chain().focus().toggleOrderedList().run()}
                >
                  <ListOrdered className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  type="button"
                  onClick={() => editor.chain().focus().toggleBlockquote().run()}
                >
                  <Quote className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  type="button"
                  onClick={() => {
                    const url = window.prompt('URL')
                    if (!url) return
                    editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run()
                  }}
                >
                  <Link2 className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  type="button"
                  onClick={() => {
                    const url = window.prompt('Image URL')
                    if (!url) return
                    editor.chain().focus().setImage({ src: url }).run()
                  }}
                >
                  <ImageIcon className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  type="button"
                  onClick={() => editor.chain().focus().undo().run()}
                >
                  <Undo2 className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  type="button"
                  onClick={() => editor.chain().focus().redo().run()}
                >
                  <Redo2 className="h-4 w-4" />
                </Button>
              </>
            )}
          </div>
        </div>
      </div>

      {showPrefs && (
        <div className="absolute bottom-20 left-1/2 z-50 w-64 -translate-x-1/2 rounded border bg-card p-3 shadow-lg">
          <div className="mb-2 text-xs font-semibold">{t('page.textStudio.editor.display')}</div>
          <label className="mb-2 block text-xs text-muted-foreground">
            {t('page.textStudio.editor.width')}
            <div className="mt-1">
              <SelectMenu
                options={[
                  { value: 'narrow', label: t('page.textStudio.editor.width.narrow') },
                  { value: 'comfortable', label: t('page.textStudio.editor.width.comfortable') },
                  { value: 'wide', label: t('page.textStudio.editor.width.wide') },
                ]}
                value={prefs.width}
                onValueChange={(value) => {
                  const next = typeof value === 'string' ? value : prefs.width
                  onPrefsChange({
                    ...prefs,
                    width: next as TextEditorPrefs['width'],
                  })
                }}
                className="z-[200]"
                triggerClassName="h-8 w-full justify-between text-xs"
              />
            </div>
          </label>
          <label className="mb-2 block text-xs text-muted-foreground">
            {t('page.textStudio.editor.fontSize', { size: prefs.fontSize })}
            <input
              type="range"
              min={14}
              max={22}
              value={prefs.fontSize}
              className="mt-1 w-full"
              onChange={e => onPrefsChange({ ...prefs, fontSize: Number(e.target.value) })}
            />
          </label>
          <label className="block text-xs text-muted-foreground">
            {t('page.textStudio.editor.lineHeight', { value: prefs.lineHeight })}
            <input
              type="range"
              min={1.4}
              max={2.2}
              step={0.1}
              value={prefs.lineHeight}
              className="mt-1 w-full"
              onChange={e => onPrefsChange({ ...prefs, lineHeight: Number(e.target.value) })}
            />
          </label>
        </div>
      )}
    </div>
  )
}
