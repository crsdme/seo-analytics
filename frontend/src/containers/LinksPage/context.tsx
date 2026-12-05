import {
  createContext,
  use,
  useCallback,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { CheckInterval, LinkDTO } from '@seo/shared'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { toApiError } from '@/api/errors'
import {
  useCheckLinks,
  useCreateLink,
  useEditLink,
  useRemoveLink,
  useSerpIndexLinks,
} from '@/api/hooks/link'

export type LinkFormValues = {
  projectId: string
  sourceUrl: string
  targetUrl: string
  expectedAnchor: string
  categoryId: string
  checkInterval: CheckInterval
}

type LinksPageContextValue = {
  isModalOpen: boolean
  isEdit: boolean
  selected: LinkDTO | undefined
  historyLink: LinkDTO | undefined
  isHistoryOpen: boolean
  isSubmitting: boolean
  openModal: (link?: LinkDTO) => void
  closeModal: () => void
  openHistory: (link: LinkDTO) => void
  closeHistory: () => void
  submit: (values: LinkFormValues) => Promise<void>
  removeEntities: (ids: string[]) => Promise<void>
  checkEntities: (ids: string[]) => Promise<void>
  serpIndexEntities: (ids: string[]) => Promise<void>
}

const LinksPageContext = createContext<LinksPageContextValue | null>(null)

const emptyForm = (): LinkFormValues => ({
  projectId: '',
  sourceUrl: '',
  targetUrl: '',
  expectedAnchor: '',
  categoryId: '',
  checkInterval: 'daily',
})

export function LinksPageProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isEdit, setIsEdit] = useState(false)
  const [selected, setSelected] = useState<LinkDTO | undefined>()
  const [historyLink, setHistoryLink] = useState<LinkDTO | undefined>()
  const [isHistoryOpen, setIsHistoryOpen] = useState(false)
  const create = useCreateLink()
  const edit = useEditLink()
  const remove = useRemoveLink()
  const check = useCheckLinks()
  const serpIndex = useSerpIndexLinks()

  const closeModal = useCallback(() => {
    setIsModalOpen(false)
    setIsEdit(false)
    setSelected(undefined)
  }, [])

  const openModal = useCallback((link?: LinkDTO) => {
    setSelected(link)
    setIsEdit(Boolean(link))
    setIsModalOpen(true)
  }, [])

  const openHistory = useCallback((link: LinkDTO) => {
    setHistoryLink(link)
    setIsHistoryOpen(true)
  }, [])

  const closeHistory = useCallback(() => {
    setIsHistoryOpen(false)
    setHistoryLink(undefined)
  }, [])

  const submit = useCallback(async (values: LinkFormValues) => {
    try {
      if (isEdit && selected) {
        await edit.mutateAsync({
          id: selected.id,
          sourceUrl: values.sourceUrl,
          targetUrl: values.targetUrl,
          expectedAnchor: values.expectedAnchor || null,
          categoryId: values.categoryId || null,
          checkInterval: values.checkInterval,
        })
        toast.success(t('toast.updated'))
      }
      else {
        await create.mutateAsync({
          projectId: values.projectId,
          sourceUrl: values.sourceUrl,
          targetUrl: values.targetUrl,
          expectedAnchor: values.expectedAnchor || null,
          categoryId: values.categoryId || null,
          checkInterval: values.checkInterval,
          isActive: true,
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

  const checkEntities = useCallback(async (ids: string[]) => {
    try {
      await check.mutateAsync(ids)
      toast.success(t('toast.updated'))
    }
    catch {
      toast.error(t('toast.error'))
    }
  }, [check, t])

  const serpIndexEntities = useCallback(async (ids: string[]) => {
    try {
      const result = await serpIndex.mutateAsync(ids) as {
        enqueued?: string[]
        skipped?: string[]
      }
      const enqueued = result.enqueued?.length ?? 0
      if (enqueued > 0) {
        toast.success(t('page.links.serpEnqueued', { count: enqueued }))
      }
      else {
        toast.error(t('toast.error'))
      }
    }
    catch (err) {
      toast.error(toApiError(err).message || t('toast.error'))
    }
  }, [serpIndex, t])

  const value = useMemo(() => ({
    isModalOpen,
    isEdit,
    selected,
    historyLink,
    isHistoryOpen,
    isSubmitting:
      create.isPending
      || edit.isPending
      || remove.isPending
      || check.isPending
      || serpIndex.isPending,
    openModal,
    closeModal,
    openHistory,
    closeHistory,
    submit,
    removeEntities,
    checkEntities,
    serpIndexEntities,
  }), [
    check.isPending,
    checkEntities,
    closeHistory,
    closeModal,
    create.isPending,
    edit.isPending,
    historyLink,
    isEdit,
    isHistoryOpen,
    isModalOpen,
    openHistory,
    openModal,
    remove.isPending,
    removeEntities,
    selected,
    serpIndex.isPending,
    serpIndexEntities,
    submit,
  ])

  return <LinksPageContext value={value}>{children}</LinksPageContext>
}

export function useLinksPage() {
  const ctx = use(LinksPageContext)
  if (!ctx) throw new Error('useLinksPage must be used within LinksPageProvider')
  return ctx
}

export function linkToFormValues(link?: LinkDTO, fallbackProjectId = ''): LinkFormValues {
  if (!link) {
    return { ...emptyForm(), projectId: fallbackProjectId }
  }
  return {
    projectId: link.projectId,
    sourceUrl: link.sourceUrl,
    targetUrl: link.targetUrl,
    expectedAnchor: link.expectedAnchor ?? '',
    categoryId: link.categoryId ?? '',
    checkInterval: link.checkInterval,
  }
}
