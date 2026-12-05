import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

import { ProjectFavicon, SelectMenu } from '@/components'
import {
  SidebarMenu,
  SidebarMenuItem,
  useSidebar,
} from '@/components/ui'
import { useActiveProject } from '@/contexts/ActiveProjectContext'
import { cn } from 'cn'

export function ProjectSwitcher() {
  const { t } = useTranslation()
  const { state } = useSidebar()
  const { projectId, project, projects, setProjectId } = useActiveProject()
  const collapsed = state === 'collapsed'

  const options = useMemo(
    () => projects.map(p => ({ value: p.id, label: p.name })),
    [projects],
  )

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <SelectMenu
          options={options}
          value={projectId}
          onValueChange={(value) => {
            setProjectId(typeof value === 'string' && value ? value : undefined)
          }}
          isSearch
          clearable
          className="min-w-56"
          triggerClassName={cn(
            'h-14 border-sidebar-border bg-sidebar px-2 text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
            collapsed && 'size-10 justify-center p-0 [&>span:last-child]:hidden',
          )}
          placeholder={t('activeProject.placeholder')}
          renderOption={(option) => {
            const item = projects.find(p => p.id === option.value)
            if (!item) return option.label
            return (
              <span className="flex min-w-0 items-center gap-2">
                <ProjectFavicon domain={item.domain} name={item.name} size="sm" />
                <span className="truncate">{item.name}</span>
              </span>
            )
          }}
          renderValue={() => {
            if (!project) {
              return collapsed
                ? <span className="text-sm font-bold">?</span>
                : t('activeProject.placeholder')
            }
            return (
              <span className="flex min-w-0 items-center gap-2.5">
                <ProjectFavicon
                  domain={project.domain}
                  name={project.name}
                  size="md"
                />
                {!collapsed && (
                  <span className="grid min-w-0 flex-1 text-left text-sm leading-tight">
                    <span className="truncate font-semibold">{project.name}</span>
                    <span className="truncate text-xs text-muted-foreground">
                      {project.domain}
                    </span>
                  </span>
                )}
              </span>
            )
          }}
        />
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
