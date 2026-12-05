import type { ReactNode } from 'react'

import { Badge } from './badge'
import { cn } from '@/utils/lib/utils'
import { contrastForeground, normalizeHexColor } from '@/utils/lib/color-contrast'

export function ColorBadge({
  color,
  children,
  className,
}: {
  color?: string | null
  children: ReactNode
  className?: string
}) {
  const background = normalizeHexColor(color ?? '') ?? '#64748b'
  const foreground = contrastForeground(background)

  return (
    <Badge
      variant="outline"
      className={cn('border-transparent font-medium', className)}
      style={{ backgroundColor: background, color: foreground }}
    >
      {children}
    </Badge>
  )
}
