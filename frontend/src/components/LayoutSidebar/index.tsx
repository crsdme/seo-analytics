import * as React from 'react'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
} from '@/components/ui'
import { useActiveProject } from '@/contexts/ActiveProjectContext'
import { NAV_FOOTER_ITEMS, NAV_SECTIONS, type NavMenuItem } from '@/utils/constants'
import { SIDEMENU_ICONS } from './icons'
import { NavMain, type NavMainItem } from './navMain'
import { NavUser } from './navUser'
import { ProjectSwitcher } from './projectSwitcher'

function mapNavItem(item: NavMenuItem, t: (key: string) => string): NavMainItem {
  return {
    title: t(item.titleKey),
    url: item.url,
    external: item.external,
    icon: SIDEMENU_ICONS[item.icon],
    items: item.items?.map(sub => ({
      title: t(sub.titleKey),
      url: sub.url,
      external: sub.external,
    })),
  }
}

export function LayoutSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const { t } = useTranslation()
  const { project } = useActiveProject()

  const sections = useMemo(() => {
    const mapped = NAV_SECTIONS.map(section => ({
      id: section.id,
      label: t(section.titleKey),
      items: section.items.map(item => mapNavItem(item, t)),
    }))

    const masterId = project?.masterSheetId
    mapped.push({
      id: 'project-file',
      label: t('nav.sectionProjectFile'),
      items: [
        {
          title: t('nav.projectIndex'),
          url: masterId
            ? `https://docs.google.com/spreadsheets/d/${masterId}/edit`
            : undefined,
          external: true,
          disabled: !masterId,
          icon: SIDEMENU_ICONS.Sheet,
        },
      ],
    })

    return mapped
  }, [project?.masterSheetId, t])

  const navFooter = NAV_FOOTER_ITEMS.map(item => mapNavItem(item, t))

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <ProjectSwitcher />
      </SidebarHeader>
      <SidebarContent>
        {sections.map(section => (
          <NavMain key={section.id} items={section.items} label={section.label} />
        ))}
      </SidebarContent>
      <SidebarFooter>
        <NavMain items={navFooter} label={false} />
        <NavUser />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
