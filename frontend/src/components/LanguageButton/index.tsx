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

export function LanguageButton() {
  const { i18n, t } = useTranslation()

  const selectLanguage = (language: string) => {
    void i18n.changeLanguage(language)
    localStorage.setItem(STORAGE_KEY, language)
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button variant="outline" size="icon" className="rounded-md" aria-label={t('nav.language')}>
            <Languages className="h-4 w-4" />
          </Button>
        }
      />
      <DropdownMenuContent align="end">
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
