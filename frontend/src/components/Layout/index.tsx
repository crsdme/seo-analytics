import { Outlet } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

import { LanguageButton } from '@/components/LanguageButton'
import { LayoutSidebar } from '@/components/LayoutSidebar'
import { NotificationBell } from '@/components/NotificationBell'
import { LoginDialog } from '@/components/LoginDialog'
import { ThemeButton } from '@/components/ThemeButton'
import {
  Separator,
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
  TooltipProvider,
} from '@/components/ui'
import { ActiveProjectProvider } from '@/contexts/ActiveProjectContext'
import { useAuth } from '@/contexts/AuthContext'

export default function Layout() {
  const { t } = useTranslation()
  const { isAuthenticated, isLoading } = useAuth()

  return (
    <TooltipProvider>
      <SidebarProvider>
        <ActiveProjectProvider>
          <LayoutSidebar />
          <SidebarInset>
            <header className="flex h-16 shrink-0 items-center gap-2 transition-[width,height] ease-linear group-has-[[data-collapsible=icon]]/sidebar-wrapper:h-12">
              <div className="flex items-center gap-2 px-4">
                <SidebarTrigger className="-ml-1" />
                <Separator orientation="vertical" className="mr-2 min-h-6" />
              </div>
              <div className="ml-auto flex items-center gap-2 px-4">
                <NotificationBell />
                <ThemeButton />
                <LanguageButton />
              </div>
            </header>
            <div className="px-6 pb-8 pt-2">
              {isLoading
                ? (
                    <p className="text-sm text-muted-foreground">{t('form.loading')}</p>
                  )
                : isAuthenticated
                  ? <Outlet />
                  : null}
            </div>
          </SidebarInset>
          {!isLoading && !isAuthenticated && <LoginDialog />}
        </ActiveProjectProvider>
      </SidebarProvider>
    </TooltipProvider>
  )
}
