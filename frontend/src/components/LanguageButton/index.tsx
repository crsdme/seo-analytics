import { Languages } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui'

const UI_LANGUAGES = [
  { code: 'ru', label: 'Русский' },
  { code: 'en', label: 'English' },
] as const

const STORAGE_KEY = 'seo.app.language'

type LanguageButtonProps = {
  size?: 'icon' | 'icon-sm'
  variant?: 'outline' | 'ghost'
}

export function LanguageButton({ size = 'icon', variant = 'outline' }: LanguageButtonProps = {}) {
  const { i18n, t } = useTranslation()

  const selectLanguage = (language: string) => {
    void i18n.changeLanguage(language)
    localStorage.setItem(STORAGE_KEY, language)
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button variant={variant} size={size} className="rounded" aria-label={t('nav.language')}>
            <Languages className={size === 'icon-sm' ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
          </Button>
        }
      />
      <DropdownMenuContent align="end" className="z-[200]">
        {UI_LANGUAGES.map(lang => (
          <DropdownMenuItem
            key={lang.code}
            onClick={() => selectLanguage(lang.code)}
            className={i18n.language === lang.code ? 'bg-accent' : undefined}
          >
            {lang.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function readStoredLanguage(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY)
  }
  catch {
    return null
  }
}
