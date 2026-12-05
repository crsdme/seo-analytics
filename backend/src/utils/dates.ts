import type { CheckInterval } from '@seo/shared'

export function toIso(date: Date | null | undefined): string | null {
  if (!date) return null
  return date.toISOString()
}

export function toIsoRequired(date: Date): string {
  return date.toISOString()
}

export function computeNextCheckAt(
  interval: CheckInterval,
  from: Date = new Date(),
): Date | null {
  if (interval === 'manual') return null
  const next = new Date(from)
  if (interval === 'hourly') next.setHours(next.getHours() + 1)
  if (interval === 'daily') next.setDate(next.getDate() + 1)
  if (interval === 'weekly') next.setDate(next.getDate() + 7)
  return next
}
