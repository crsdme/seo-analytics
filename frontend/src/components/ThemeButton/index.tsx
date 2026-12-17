import { Monitor, Moon, Sun } from 'lucide-react'
import { useTheme } from 'next-themes'
import { useTranslation } from 'react-i18next'

import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui'

const THEME_OPTIONS = [
  { value: 'light', labelKey: 'nav.theme.light', Icon: Sun },
  { value: 'dark', labelKey: 'nav.theme.dark', Icon: Moon },
  { value: 'system', labelKey: 'nav.theme.system', Icon: Monitor },
] as const

type ThemeButtonProps = {
  size?: 'icon' | 'icon-sm'
  variant?: 'outline' | 'ghost'
}

export function ThemeButton({ size = 'icon', variant = 'outline' }: ThemeButtonProps = {}) {
  const { theme, setTheme } = useTheme()
  const { t } = useTranslation()
  const iconSize = size === 'icon-sm' ? 'h-3.5 w-3.5' : 'h-4 w-4'

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant={variant}
            size={size}
            className="relative rounded"
            aria-label={t('nav.theme')}
          >
            <Sun className={`${iconSize} scale-100 rotate-0 transition-all dark:scale-0 dark:-rotate-90`} />
            <Moon className={`absolute ${iconSize} scale-0 rotate-90 transition-all dark:scale-100 dark:rotate-0`} />
          </Button>
        }
      />
      <DropdownMenuContent align="end" className="z-[200]">
        {THEME_OPTIONS.map(({ value, labelKey, Icon }) => (
          <DropdownMenuItem
            key={value}
            onClick={() => setTheme(value)}
            className={theme === value ? 'bg-accent' : undefined}
          >
            <Icon className="h-4 w-4" />
            {t(labelKey)}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
