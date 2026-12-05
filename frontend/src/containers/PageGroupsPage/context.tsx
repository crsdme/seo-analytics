import {
  createContext,
  use,
  useCallback,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { PageGroupDTO } from '@seo/shared'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import {
  useCreatePageGroup,
  useEditPageGroup,
  useRemovePageGroup,
} from '@/api/hooks/page-group'

export type PageGroupFormValues = {
  projectId: string
  name: string
  color: string
}

type PageGroupsPageContextValue = {
  isModalOpen: boolean
  isEdit: boolean
  selected: PageGroupDTO | undefined
  isSubmitting: boolean
  openModal: (group?: PageGroupDTO) => void
  closeModal: () => void
  submit: (values: PageGroupFormValues) => Promise<void>
  removeEntities: (ids: string[]) => Promise<void>
}

const PageGroupsPageContext = createContext<PageGroupsPageContextValue | null>(null)

export function PageGroupsPageProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isEdit, setIsEdit] = useState(false)
  const [selected, setSelected] = useState<PageGroupDTO | undefined>()
  const create = useCreatePageGroup()
  const edit = useEditPageGroup()
  const remove = useRemovePageGroup()

  const closeModal = useCallback(() => {
    setIsModalOpen(false)
    setIsEdit(false)
    setSelected(undefined)
  }, [])

  const openModal = useCallback((group?: PageGroupDTO) => {
    setSelected(group)
    setIsEdit(Boolean(group))
    setIsModalOpen(true)
  }, [])

  const submit = useCallback(async (values: PageGroupFormValues) => {
    try {
      if (isEdit && selected) {
        await edit.mutateAsync({ id: selected.id, name: values.name, color: values.color })
        toast.success(t('toast.updated'))
      }
      else {
        await create.mutateAsync({
          projectId: values.projectId,
          name: values.name,
          color: values.color,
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

  return <PageGroupsPageContext value={value}>{children}</PageGroupsPageContext>
}

export function usePageGroupsPage() {
  const ctx = use(PageGroupsPageContext)
  if (!ctx) throw new Error('usePageGroupsPage must be used within PageGroupsPageProvider')
  return ctx
}
