import type { ProjectDTO } from '@seo/shared'
import { Copy, Pencil, Trash } from 'lucide-react'
import type { KeyboardEvent, MouseEvent } from 'react'
import { useTranslation } from 'react-i18next'

import { useProjects } from '@/api/hooks/project'
import { ProjectFavicon, TableActionDropdown, TablePagination } from '@/components'
import {
  Card,
  CardAction,
  CardDescription,
  CardHeader,
  CardTitle,
  Skeleton,
} from '@/components/ui'
import { useActiveProject } from '@/contexts/ActiveProjectContext'
import { useListQueryState } from '@/utils/hooks'
import { cn } from '@/utils/lib/utils'
import { useProjectsPage } from '../context'

function ProjectCard({ project }: { project: ProjectDTO }) {
  const { t } = useTranslation()
  const { openModal, removeEntities } = useProjectsPage()
  const { projectId, setProjectId } = useActiveProject()
  const isActive = projectId === project.id

  function selectProject() {
    setProjectId(project.id)
  }

  function onCardClick(event: MouseEvent) {
    const target = event.target as HTMLElement | null
    if (target?.closest('[data-slot^="dropdown-menu"], button, a')) return
    selectProject()
  }

  function onCardKeyDown(event: KeyboardEvent) {
    if (event.key !== 'Enter' && event.key !== ' ') return
    event.preventDefault()
    selectProject()
  }

  return (
    <Card
      size="sm"
      role="button"
      tabIndex={0}
      aria-pressed={isActive}
      onClick={onCardClick}
      onKeyDown={onCardKeyDown}
      className={cn(
        'cursor-pointer transition-colors hover:bg-muted/40',
        isActive && 'border-primary bg-primary/5 ring-1 ring-primary/30',
      )}
    >
      <CardHeader className="items-center gap-0 has-data-[slot=card-description]:grid-rows-none">
        <div className="flex min-w-0 items-center gap-3">
          <ProjectFavicon domain={project.domain} name={project.name} />
          <div className="min-w-0">
            <CardTitle className="truncate">{project.name}</CardTitle>
            <CardDescription className="truncate">
              {project.domain}
              <span className="text-muted-foreground/80">
                {' · '}
                {t('page.projects.columns.priority')}
                {': '}
                {project.priority}
              </span>
            </CardDescription>
          </div>
        </div>
        <CardAction className="self-center">
          <TableActionDropdown
            actions={[
              {
                permission: ['other.admin', 'project.get'],
                onClick: async () => navigator.clipboard.writeText(project.id),
                label: t('table.copy'),
                icon: <Copy className="h-4 w-4" />,
              },
              {
                permission: 'project.edit',
                onClick: () => openModal(project),
                label: t('table.edit'),
                icon: <Pencil className="h-4 w-4" />,
              },
              {
                permission: 'project.remove',
                onClick: () => removeEntities([project.id]),
                label: t('table.delete'),
                icon: <Trash className="h-4 w-4" />,
                isDestructive: true,
                isConfirm: true,
              },
            ]}
          />
        </CardAction>
      </CardHeader>
    </Card>
  )
}

function ProjectCardSkeleton() {
  return (
    <Card size="sm">
      <CardHeader>
        <div className="flex items-center gap-3">
          <Skeleton className="size-10 shrink-0 rounded-md" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        </div>
      </CardHeader>
    </Card>
  )
}

export function ProjectCards() {
  const { t } = useTranslation()

  const { pagination, setPagination } = useListQueryState({
    defaults: { pagination: { current: 1, pageSize: 12 } },
  })

  const query = useProjects({
    page: pagination.current,
    limit: pagination.pageSize,
  })

  const items = query.data?.items ?? []
  const total = query.data?.meta.total ?? 0
  const totalPages = query.data?.meta.totalPages ?? 1
  const showSkeleton = query.isLoading || query.isFetching

  return (
    <div className="mt-6 space-y-4">
      {showSkeleton
        ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: pagination.pageSize }).map((_, index) => (
                <ProjectCardSkeleton key={`skeleton-${index}`} />
              ))}
            </div>
          )
        : items.length
          ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {items.map(project => (
                  <ProjectCard key={project.id} project={project} />
                ))}
              </div>
            )
          : (
              <div className="rounded-lg border border-dashed py-16 text-center text-sm text-muted-foreground">
                {t('table.noResults')}
              </div>
            )}

      {totalPages > 1 && (
        <TablePagination
          pagination={pagination}
          totalPages={totalPages}
          changePagination={setPagination}
          totalCount={total}
        />
      )}
    </div>
  )
}
