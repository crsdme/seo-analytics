import {
  createContext,
  use,
  useCallback,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { KeywordDTO } from '@seo/shared'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import {
  useAttachKeywordPages,
  useCreateKeyword,
  useDetachKeywordPages,
  useEditKeyword,
  useRemoveKeywords,
} from '@/api/hooks/keyword'

export type KeywordFormValues = {
  projectId: string
  phrase: string
  locale: string
  frequency: string
  segmentIds: string[]
  priority: string
}

type KeywordsPageContextValue = {
  isModalOpen: boolean
  isAttachOpen: boolean
  isEdit: boolean
  selected: KeywordDTO | undefined
  isSubmitting: boolean
  openModal: (keyword?: KeywordDTO) => void
  closeModal: () => void
  openAttach: (keyword: KeywordDTO) => void
  closeAttach: () => void
  submit: (values: KeywordFormValues) => Promise<void>
  removeEntities: (ids: string[]) => Promise<void>
  attachPages: (sitePageIds: string[]) => Promise<void>
  detachPages: (sitePageIds: string[]) => Promise<void>
}

const KeywordsPageContext = createContext<KeywordsPageContextValue | null>(null)

export function KeywordsPageProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isAttachOpen, setIsAttachOpen] = useState(false)
  const [isEdit, setIsEdit] = useState(false)
  const [selected, setSelected] = useState<KeywordDTO | undefined>()
  const create = useCreateKeyword()
  const edit = useEditKeyword()
  const remove = useRemoveKeywords()
  const attach = useAttachKeywordPages()
  const detach = useDetachKeywordPages()

  const closeModal = useCallback(() => {
    setIsModalOpen(false)
    setIsEdit(false)
    setSelected(undefined)
  }, [])

  const closeAttach = useCallback(() => {
    setIsAttachOpen(false)
    setSelected(undefined)
  }, [])

  const openModal = useCallback((keyword?: KeywordDTO) => {
    setSelected(keyword)
    setIsEdit(Boolean(keyword))
    setIsModalOpen(true)
  }, [])

  const openAttach = useCallback((keyword: KeywordDTO) => {
    setSelected(keyword)
    setIsAttachOpen(true)
  }, [])

  const submit = useCallback(async (values: KeywordFormValues) => {
    const frequency = values.frequency.trim() === ''
      ? null
      : Number.parseInt(values.frequency, 10)
    const priority = values.priority.trim() === ''
      ? 0
      : Number.parseInt(values.priority, 10)

    try {
      if (isEdit && selected) {
        await edit.mutateAsync({
          id: selected.id,
          phrase: values.phrase,
          locale: values.locale.trim() || null,
          frequency: Number.isFinite(frequency) ? frequency : null,
          segmentIds: values.segmentIds,
          priority: Number.isFinite(priority) ? priority : 0,
        })
        toast.success(t('toast.updated'))
      }
      else {
        await create.mutateAsync({
          projectId: values.projectId,
          phrase: values.phrase,
          locale: values.locale.trim() || null,
          frequency: Number.isFinite(frequency) ? frequency : null,
          segmentIds: values.segmentIds,
          priority: Number.isFinite(priority) ? priority : 0,
          sitePageIds: [],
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

  const attachPages = useCallback(async (sitePageIds: string[]) => {
    if (!selected) return
    try {
      const result = await attach.mutateAsync({ keywordId: selected.id, sitePageIds })
      toast.success(t('page.keywords.attachDone', { count: result.attached }))
      closeAttach()
    }
    catch {
      toast.error(t('toast.error'))
    }
  }, [attach, closeAttach, selected, t])

  const detachPages = useCallback(async (sitePageIds: string[]) => {
    if (!selected) return
    try {
      const result = await detach.mutateAsync({ keywordId: selected.id, sitePageIds })
      toast.success(t('page.keywords.detachDone', { count: result.detached }))
    }
    catch {
      toast.error(t('toast.error'))
    }
  }, [detach, selected, t])

  const value = useMemo(() => ({
    isModalOpen,
    isAttachOpen,
    isEdit,
    selected,
    isSubmitting:
      create.isPending
      || edit.isPending
      || remove.isPending
      || attach.isPending
      || detach.isPending,
    openModal,
    closeModal,
    openAttach,
    closeAttach,
    submit,
    removeEntities,
    attachPages,
    detachPages,
  }), [
    attach.isPending,
    attachPages,
    closeAttach,
    closeModal,
    create.isPending,
    detach.isPending,
    detachPages,
    edit.isPending,
    isAttachOpen,
    isEdit,
    isModalOpen,
    openAttach,
    openModal,
    remove.isPending,
    removeEntities,
    selected,
    submit,
  ])

  return <KeywordsPageContext value={value}>{children}</KeywordsPageContext>
}

export function useKeywordsPage() {
  const ctx = use(KeywordsPageContext)
  if (!ctx) throw new Error('useKeywordsPage must be used within KeywordsPageProvider')
  return ctx
}
