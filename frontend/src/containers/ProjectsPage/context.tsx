import {
  createContext,
  use,
  useCallback,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { ProjectDTO } from '@seo/shared'
import { toast } from 'sonner'
import { useTranslation } from 'react-i18next'

import { useCreateProject, useEditProject, useRemoveProject } from '@/api/hooks/project'

export type ProjectFormValues = {
  name: string
  domain: string
  priority: number
  gscPropertyUri: string
  gaPropertyId: string
  driveFolderId: string
  contentSelector: string
  googleConnectionId: string
}

type ProjectsPageContextValue = {
  isModalOpen: boolean
  isEdit: boolean
  selected: ProjectDTO | undefined
  isSubmitting: boolean
  openModal: (project?: ProjectDTO) => void
  closeModal: () => void
  submit: (values: ProjectFormValues) => Promise<void>
  removeEntities: (ids: string[]) => Promise<void>
}

const ProjectsPageContext = createContext<ProjectsPageContextValue | null>(null)

export function ProjectsPageProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isEdit, setIsEdit] = useState(false)
  const [selected, setSelected] = useState<ProjectDTO | undefined>()
  const create = useCreateProject()
  const edit = useEditProject()
  const remove = useRemoveProject()

  const closeModal = useCallback(() => {
    setIsModalOpen(false)
    setIsEdit(false)
    setSelected(undefined)
  }, [])

  const openModal = useCallback((project?: ProjectDTO) => {
    setSelected(project)
    setIsEdit(Boolean(project))
    setIsModalOpen(true)
  }, [])

  const submit = useCallback(async (values: ProjectFormValues) => {
    try {
      if (isEdit && selected) {
        await edit.mutateAsync({
          id: selected.id,
          name: values.name,
          domain: values.domain,
          priority: values.priority,
          gscPropertyUri: values.gscPropertyUri || null,
          gaPropertyId: values.gaPropertyId || null,
          driveFolderId: values.driveFolderId || null,
          contentSelector: values.contentSelector || null,
          googleConnectionId: values.googleConnectionId || null,
        })
        toast.success(t('toast.updated'))
      }
      else {
        await create.mutateAsync({
          name: values.name,
          domain: values.domain,
          priority: values.priority,
        })
        toast.success(t('toast.created'))
      }
      closeModal()
    }
    catch (err) {
      toast.error(t('toast.error'))
      throw err
    }
  }, [closeModal, create, edit, isEdit, selected, t])

  const removeEntities = useCallback(async (ids: string[]) => {
    try {
      await remove.mutateAsync(ids)
      toast.success(t('toast.removed'))
    }
    catch {
      toast.error(t('toast.error'))
    }
  }, [remove, t])

  const value = useMemo(() => ({
    isModalOpen,
    isEdit,
    selected,
    isSubmitting: create.isPending || edit.isPending || remove.isPending,
    openModal,
    closeModal,
    submit,
    removeEntities,
  }), [
    closeModal,
    create.isPending,
    edit.isPending,
    remove.isPending,
    isEdit,
    isModalOpen,
    openModal,
    removeEntities,
    selected,
    submit,
  ])

  return <ProjectsPageContext value={value}>{children}</ProjectsPageContext>
}

export function useProjectsPage() {
  const ctx = use(ProjectsPageContext)
  if (!ctx) throw new Error('useProjectsPage must be used within ProjectsPageProvider')
  return ctx
}
