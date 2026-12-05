import {
  createContext,
  use,
  useCallback,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { KeywordSegmentDTO } from '@seo/shared'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import {
  useCreateKeywordSegment,
  useEditKeywordSegment,
  useRemoveKeywordSegment,
} from '@/api/hooks/keyword-segment'

export type KeywordSegmentFormValues = {
  projectId: string
  name: string
  color: string
}

type KeywordSegmentsPageContextValue = {
  isModalOpen: boolean
  isEdit: boolean
  selected: KeywordSegmentDTO | undefined
  isSubmitting: boolean
  openModal: (segment?: KeywordSegmentDTO) => void
  closeModal: () => void
  submit: (values: KeywordSegmentFormValues) => Promise<void>
  removeEntities: (ids: string[]) => Promise<void>
}

const KeywordSegmentsPageContext = createContext<KeywordSegmentsPageContextValue | null>(null)

export function KeywordSegmentsPageProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isEdit, setIsEdit] = useState(false)
  const [selected, setSelected] = useState<KeywordSegmentDTO | undefined>()
  const create = useCreateKeywordSegment()
  const edit = useEditKeywordSegment()
  const remove = useRemoveKeywordSegment()

  const closeModal = useCallback(() => {
    setIsModalOpen(false)
    setIsEdit(false)
    setSelected(undefined)
  }, [])

  const openModal = useCallback((segment?: KeywordSegmentDTO) => {
    setSelected(segment)
    setIsEdit(Boolean(segment))
    setIsModalOpen(true)
  }, [])

  const submit = useCallback(async (values: KeywordSegmentFormValues) => {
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

  return <KeywordSegmentsPageContext value={value}>{children}</KeywordSegmentsPageContext>
}

export function useKeywordSegmentsPage() {
  const ctx = use(KeywordSegmentsPageContext)
  if (!ctx) throw new Error('useKeywordSegmentsPage must be used within KeywordSegmentsPageProvider')
  return ctx
}
