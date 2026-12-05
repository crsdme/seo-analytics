import {
  createContext,
  use,
  useCallback,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { SitePageDTO } from '@seo/shared'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { toApiError } from '@/api/errors'
import {
  useAuditSitePages,
  useCreateSitePage,
  useEditSitePage,
  useRemoveSitePages,
  useSitePageAuditWatcher,
} from '@/api/hooks/site-page'

export type SitePageFormValues = {
  projectId: string
  url: string
  groupIds: string[]
}

type SitePagesPageContextValue = {
  isModalOpen: boolean
  isEdit: boolean
  selected: SitePageDTO | undefined
  isImportOpen: boolean
  isSubmitting: boolean
  openModal: (page?: SitePageDTO) => void
  closeModal: () => void
  openImport: () => void
  closeImport: () => void
  submit: (values: SitePageFormValues) => Promise<void>
  removeEntities: (ids: string[]) => Promise<void>
  auditEntities: (ids: string[]) => Promise<void>
}

const SitePagesPageContext = createContext<SitePagesPageContextValue | null>(null)

export function SitePagesPageProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isEdit, setIsEdit] = useState(false)
  const [selected, setSelected] = useState<SitePageDTO | undefined>()
  const [isImportOpen, setIsImportOpen] = useState(false)
  useSitePageAuditWatcher()
  const create = useCreateSitePage()
  const edit = useEditSitePage()
  const remove = useRemoveSitePages()
  const audit = useAuditSitePages()

  const closeModal = useCallback(() => {
    setIsModalOpen(false)
    setIsEdit(false)
    setSelected(undefined)
  }, [])

  const openModal = useCallback((page?: SitePageDTO) => {
    setSelected(page)
    setIsEdit(Boolean(page))
    setIsModalOpen(true)
  }, [])

  const submit = useCallback(async (values: SitePageFormValues) => {
    try {
      if (isEdit && selected) {
        await edit.mutateAsync({
          id: selected.id,
          url: values.url,
          groupIds: values.groupIds,
        })
        toast.success(t('toast.updated'))
      }
      else {
        await create.mutateAsync({
          projectId: values.projectId,
          url: values.url,
          groupIds: values.groupIds,
        })
        toast.success(t('toast.created'))
      }
      closeModal()
    }
    catch (err) {
      toast.error(toApiError(err).message || t('toast.error'))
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

  const auditEntities = useCallback(async (ids: string[]) => {
    try {
      await audit.mutateAsync(ids)
    }
    catch {
      toast.error(t('toast.error'))
    }
  }, [audit])

  const value = useMemo(() => ({
    isModalOpen,
    isEdit,
    selected,
    isImportOpen,
    isSubmitting: create.isPending || edit.isPending || remove.isPending || audit.isPending,
    openModal,
    closeModal,
    openImport: () => setIsImportOpen(true),
    closeImport: () => setIsImportOpen(false),
    submit,
    removeEntities,
    auditEntities,
  }), [
    audit.isPending,
    auditEntities,
    closeModal,
    create.isPending,
    edit.isPending,
    isEdit,
    isImportOpen,
    isModalOpen,
    openModal,
    remove.isPending,
    removeEntities,
    selected,
    submit,
  ])

  return (
    <SitePagesPageContext.Provider value={value}>
      {children}
    </SitePagesPageContext.Provider>
  )
}

export function useSitePagesPage() {
  const ctx = use(SitePagesPageContext)
  if (!ctx) {
    throw new Error('useSitePagesPage must be used within SitePagesPageProvider')
  }
  return ctx
}
