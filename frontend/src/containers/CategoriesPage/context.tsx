import {
  createContext,
  use,
  useCallback,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { LinkCategoryDTO } from '@seo/shared'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import {
  useCreateLinkCategory,
  useEditLinkCategory,
  useRemoveLinkCategory,
} from '@/api/hooks/link-category'

export type CategoryFormValues = {
  projectId: string
  name: string
  color: string
}

type CategoriesPageContextValue = {
  isModalOpen: boolean
  isEdit: boolean
  selected: LinkCategoryDTO | undefined
  isSubmitting: boolean
  openModal: (category?: LinkCategoryDTO) => void
  closeModal: () => void
  submit: (values: CategoryFormValues) => Promise<void>
  removeEntities: (ids: string[]) => Promise<void>
}

const CategoriesPageContext = createContext<CategoriesPageContextValue | null>(null)

export function CategoriesPageProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isEdit, setIsEdit] = useState(false)
  const [selected, setSelected] = useState<LinkCategoryDTO | undefined>()
  const create = useCreateLinkCategory()
  const edit = useEditLinkCategory()
  const remove = useRemoveLinkCategory()

  const closeModal = useCallback(() => {
    setIsModalOpen(false)
    setIsEdit(false)
    setSelected(undefined)
  }, [])

  const openModal = useCallback((category?: LinkCategoryDTO) => {
    setSelected(category)
    setIsEdit(Boolean(category))
    setIsModalOpen(true)
  }, [])

  const submit = useCallback(async (values: CategoryFormValues) => {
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

  return <CategoriesPageContext value={value}>{children}</CategoriesPageContext>
}

export function useCategoriesPage() {
  const ctx = use(CategoriesPageContext)
  if (!ctx) throw new Error('useCategoriesPage must be used within CategoriesPageProvider')
  return ctx
}
