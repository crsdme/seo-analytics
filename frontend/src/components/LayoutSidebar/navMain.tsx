import type { LucideIcon } from 'lucide-react'
import { ChevronRight } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router-dom'

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,
} from '@/components/ui'
import { useActiveProject } from '@/contexts/ActiveProjectContext'

export type NavMainItem = {
  title: string
  url?: string
  external?: boolean
  icon?: LucideIcon
  isActive?: boolean
  disabled?: boolean
  items?: {
    title: string
    url: string
    external?: boolean
  }[]
}

export function NavMain({
  items,
  label,
}: {
  items: NavMainItem[]
  /** Pass `false` to hide the group label (e.g. footer settings). */
  label?: string | false
}) {
  const { t } = useTranslation()
  const location = useLocation()
  const { isMobile, setOpenMobile } = useSidebar()
  const { withProjectId } = useActiveProject()

  const handleClick = () => {
    if (isMobile) setOpenMobile(false)
  }

  return (
    <SidebarGroup>
      {label !== false && (
        <SidebarGroupLabel>{label ?? t('nav.section')}</SidebarGroupLabel>
      )}
      <SidebarMenu>
        {items.map((item) => {
          if (!item?.items) {
            const active = !item.external && item.url
              ? location.pathname === item.url || location.pathname.startsWith(`${item.url}/`)
              : false
            if (item.external) {
              const unavailable = item.disabled || !item.url
              return (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton
                    tooltip={unavailable ? t('nav.projectIndexUnavailable') : item.title}
                    isActive={false}
                    aria-disabled={unavailable || undefined}
                    render={(
                      <a
                        href={unavailable ? undefined : item.url}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(e) => {
                          if (unavailable) {
                            e.preventDefault()
                            return
                          }
                          handleClick()
                        }}
                      />
                    )}
                  >
                    {item.icon && <item.icon />}
                    <span>{item.title}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              )
            }
            return (
              <SidebarMenuItem key={item.title}>
                <SidebarMenuButton
                  tooltip={item.title}
                  isActive={active}
                  disabled={item.disabled}
                  render={(
                    <Link
                      to={item.url ? withProjectId(item.url) : ''}
                      onClick={handleClick}
                    />
                  )}
                >
                  {item.icon && <item.icon />}
                  <span>{item.title}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            )
          }

          return (
            <CollapsibleNavItem
              key={item.title}
              item={item}
              pathname={location.pathname}
              onNavigate={handleClick}
              withProjectId={withProjectId}
            />
          )
        })}
      </SidebarMenu>
    </SidebarGroup>
  )
}

function CollapsibleNavItem({
  item,
  pathname,
  onNavigate,
  withProjectId,
}: {
  item: NavMainItem
  pathname: string
  onNavigate: () => void
  withProjectId: (path: string) => string
}) {
  const childActive = item.items?.some(
    sub => pathname === sub.url || pathname.startsWith(`${sub.url}/`),
  ) ?? false
  const [open, setOpen] = useState(childActive)

  useEffect(() => {
    if (childActive) setOpen(true)
  }, [childActive])

  return (
    <SidebarMenuItem>
      <Collapsible open={open} onOpenChange={setOpen} className="group/collapsible">
        <CollapsibleTrigger
          render={(
            <SidebarMenuButton
              tooltip={item.title}
              isActive={childActive}
            />
          )}
        >
          {item.icon && <item.icon />}
          <span>{item.title}</span>
          <ChevronRight className="ml-auto transition-transform duration-200 group-data-open/collapsible:rotate-90" />
        </CollapsibleTrigger>
        <CollapsibleContent>
          <SidebarMenuSub>
            {item.items?.map((subItem) => {
              if (subItem.external) {
                return (
                  <SidebarMenuSubItem key={subItem.title}>
                    <SidebarMenuSubButton
                      isActive={false}
                      render={(
                        <a
                          href={subItem.url}
                          target="_blank"
                          rel="noreferrer"
                          onClick={onNavigate}
                        />
                      )}
                    >
                      <span>{subItem.title}</span>
                    </SidebarMenuSubButton>
                  </SidebarMenuSubItem>
                )
              }
              const active = pathname === subItem.url
              return (
                <SidebarMenuSubItem key={subItem.title}>
                  <SidebarMenuSubButton
                    isActive={active}
                    render={(
                      <Link
                        to={withProjectId(subItem.url)}
                        onClick={onNavigate}
                      />
                    )}
                  >
                    <span>{subItem.title}</span>
                  </SidebarMenuSubButton>
                </SidebarMenuSubItem>
              )
            })}
          </SidebarMenuSub>
        </CollapsibleContent>
      </Collapsible>
    </SidebarMenuItem>
  )
}
