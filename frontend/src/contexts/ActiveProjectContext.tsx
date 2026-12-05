import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  type ReactNode,
} from 'react'
import type { ProjectDTO } from '@seo/shared'
import { useSearchParams } from 'react-router-dom'

import { useProjects } from '@/api/hooks/project'
import { useAuth } from '@/contexts/AuthContext'

const STORAGE_KEY = 'seo.activeProjectId'

type ActiveProjectContextValue = {
  projectId: string | undefined
  project: ProjectDTO | undefined
  projects: ProjectDTO[]
  setProjectId: (id: string | undefined) => void
  withProjectId: (path: string) => string
}

const ActiveProjectContext = createContext<ActiveProjectContextValue | null>(null)

function readStoredProjectId(): string | undefined {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)?.trim()
    return raw || undefined
  }
  catch {
    return undefined
  }
}

function writeStoredProjectId(id: string | undefined): void {
  try {
    if (!id) localStorage.removeItem(STORAGE_KEY)
    else localStorage.setItem(STORAGE_KEY, id)
  }
  catch {
    // ignore quota / private mode
  }
}

function appendProjectId(path: string, projectId: string | undefined): string {
  if (!projectId) return path
  const [pathname, search = ''] = path.split('?')
  const params = new URLSearchParams(search)
  params.set('projectId', projectId)
  const qs = params.toString()
  return qs ? `${pathname}?${qs}` : pathname
}

export function ActiveProjectProvider({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const projectsQuery = useProjects(
    { limit: 100 },
    { placeholderData: false },
  )
  const projects = projectsQuery.data?.items ?? []

  const urlProjectId = searchParams.get('projectId') || undefined

  useEffect(() => {
    if (!isAuthenticated) return
    if (urlProjectId) return
    const stored = readStoredProjectId()
    if (!stored) return
    setSearchParams((prev) => {
      if (prev.get('projectId')) return prev
      const next = new URLSearchParams(prev)
      next.set('projectId', stored)
      return next
    }, { replace: true })
  }, [isAuthenticated, urlProjectId, setSearchParams])

  const setProjectId = useCallback((id: string | undefined) => {
    writeStoredProjectId(id)
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      const prevId = prev.get('projectId') || undefined
      if (!id) next.delete('projectId')
      else next.set('projectId', id)
      if (prevId !== id) {
        next.delete('categoryId')
        next.delete('segmentId')
        next.delete('groupId')
        next.delete('parentId')
        next.set('page', '1')
      }
      return next
    }, { replace: true })
  }, [setSearchParams])

  const withProjectId = useCallback((path: string) => {
    return appendProjectId(path, urlProjectId)
  }, [urlProjectId])

  const project = useMemo(
    () => projects.find(p => p.id === urlProjectId),
    [projects, urlProjectId],
  )

  const value = useMemo<ActiveProjectContextValue>(() => ({
    projectId: urlProjectId,
    project,
    projects,
    setProjectId,
    withProjectId,
  }), [urlProjectId, project, projects, setProjectId, withProjectId])

  return (
    <ActiveProjectContext.Provider value={value}>
      {children}
    </ActiveProjectContext.Provider>
  )
}

export function useActiveProject() {
  const ctx = useContext(ActiveProjectContext)
  if (!ctx) throw new Error('useActiveProject outside ActiveProjectProvider')
  return ctx
}
