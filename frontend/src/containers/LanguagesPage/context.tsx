import {
  createContext,
  use,
  useCallback,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { LanguageDTO } from '@seo/shared'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import {
  useCreateLanguage,
  useEditLanguage,
  useRemoveLanguage,
} from '@/api/hooks/language'

export type LanguageFormValues = {
  name: string
  code: string
  priority: number
  main: boolean
  active: boolean
}

type LanguagesPageContextValue = {
  isModalOpen: boolean
  isEdit: boolean
  selected: LanguageDTO | undefined
  isSubmitting: boolean
  openModal: (language?: LanguageDTO) => void
  closeModal: () => void
  submit: (values: LanguageFormValues) => Promise<void>
  removeEntities: (ids: string[]) => Promise<void>
}

const LanguagesPageContext = createContext<LanguagesPageContextValue | null>(null)

export function LanguagesPageProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isEdit, setIsEdit] = useState(false)
  const [selected, setSelected] = useState<LanguageDTO | undefined>()
  const create = useCreateLanguage()
  const edit = useEditLanguage()
  const remove = useRemoveLanguage()

  const closeModal = useCallback(() => {
    setIsModalOpen(false)
    setIsEdit(false)
    setSelected(undefined)
  }, [])

  const openModal = useCallback((language?: LanguageDTO) => {
    setSelected(language)
    setIsEdit(Boolean(language))
    setIsModalOpen(true)
  }, [])

  const submit = useCallback(async (values: LanguageFormValues) => {
    try {
      if (isEdit && selected) {
        await edit.mutateAsync({
          id: selected.id,
          name: values.name,
          code: values.code,
          priority: values.priority,
          main: values.main,
          active: values.active,
        })
        toast.success(t('toast.updated'))
      }
      else {
        await create.mutateAsync(values)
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

  return <LanguagesPageContext value={value}>{children}</LanguagesPageContext>
}

export function useLanguagesPage() {
  const ctx = use(LanguagesPageContext)
  if (!ctx) throw new Error('useLanguagesPage must be used within LanguagesPageProvider')
  return ctx
}
