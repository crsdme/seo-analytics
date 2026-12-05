import { Globe } from 'lucide-react'
import { useState } from 'react'

import { cn } from '@/utils/lib/utils'

function faviconUrl(domain: string) {
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`
}

const SIZE = {
  sm: { box: 'size-4 rounded-sm p-0.5', icon: 'size-3' },
  md: { box: 'size-8 rounded-md p-1', icon: 'size-4' },
  lg: { box: 'size-10 rounded-md p-1.5', icon: 'size-5' },
} as const

/** Default size for cards / lists that omit `size`. */
const DEFAULT_SIZE = 'lg' as const

export function ProjectFavicon({
  domain,
  name,
  size = DEFAULT_SIZE,
  className,
}: {
  domain: string
  name: string
  size?: keyof typeof SIZE
  className?: string
}) {
  const [failed, setFailed] = useState(false)
  const dims = SIZE[size]

  if (failed) {
    return (
      <div
        className={cn(
          'flex shrink-0 items-center justify-center bg-muted text-muted-foreground',
          dims.box,
          className,
        )}
        aria-hidden
      >
        <Globe className={dims.icon} />
      </div>
    )
  }

  return (
    <img
      src={faviconUrl(domain)}
      alt=""
      className={cn(
        'shrink-0 bg-muted object-contain',
        dims.box,
        className,
      )}
      onError={() => setFailed(true)}
      loading="lazy"
      decoding="async"
      title={name}
    />
  )
}
