import { LogOut } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@/components/ui'
import { useLogout } from '@/api/hooks/auth'
import { useAuth } from '@/contexts/AuthContext'

export function NavUser() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const logout = useLogout()

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <div className="flex flex-col gap-2 px-2 py-1.5 group-data-[collapsible=icon]:hidden">
          <div className="grid text-left text-sm leading-tight">
            <span className="truncate font-semibold">{user?.name}</span>
            <span className="truncate text-xs text-muted-foreground">{user?.login}</span>
          </div>
        </div>
        <SidebarMenuButton
          tooltip={t('nav.logout')}
          onClick={() => logout.mutate()}
          disabled={logout.isPending}
        >
          <LogOut />
          <span>{t('nav.logout')}</span>
        </SidebarMenuButton>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
