/** Normalize `#RGB` / `#RRGGBB` to `#rrggbb`, or null if invalid. */
export function normalizeHexColor(input: string): string | null {
  const raw = input.trim()
  const short = /^#([0-9A-Fa-f]{3})$/.exec(raw)
  if (short) {
    const [r, g, b] = short[1]
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase()
  }
  const full = /^#([0-9A-Fa-f]{6})$/.exec(raw)
  if (!full) return null
  return `#${full[1]}`.toLowerCase()
}

/** Pick black/white foreground for readable text on `background`. */
export function contrastForeground(background: string): '#0f172a' | '#ffffff' {
  const hex = normalizeHexColor(background) ?? '#64748b'
  const r = Number.parseInt(hex.slice(1, 3), 16)
  const g = Number.parseInt(hex.slice(3, 5), 16)
  const b = Number.parseInt(hex.slice(5, 7), 16)
  // Relative luminance (sRGB, WCAG-ish perceptual weights)
  const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
  return luminance > 0.55 ? '#0f172a' : '#ffffff'
}

export const CATEGORY_COLOR_PRESETS = [
  '#ef4444',
  '#f97316',
  '#eab308',
  '#22c55e',
  '#14b8a6',
  '#3b82f6',
  '#8b5cf6',
  '#ec4899',
  '#64748b',
  '#0f172a',
] as const
