import {
  createContext,
  use,
  useCallback,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { UserDTO } from '@seo/shared'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { useCreateUser, useEditUser, useRemoveUser } from '@/api/hooks/user'

export type UserFormValues = {
  name: string
  login: string
  password: string
  roleId: string
  active: boolean
  projectIds: string[]
}

type UsersPageContextValue = {
  isModalOpen: boolean
  isEdit: boolean
  selected: UserDTO | undefined
  isSubmitting: boolean
  openModal: (user?: UserDTO) => void
  closeModal: () => void
  submit: (values: UserFormValues) => Promise<void>
  removeEntities: (ids: string[]) => Promise<void>
}

const UsersPageContext = createContext<UsersPageContextValue | null>(null)

export function UsersPageProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isEdit, setIsEdit] = useState(false)
  const [selected, setSelected] = useState<UserDTO | undefined>()
  const create = useCreateUser()
  const edit = useEditUser()
  const remove = useRemoveUser()

  const closeModal = useCallback(() => {
    setIsModalOpen(false)
    setIsEdit(false)
    setSelected(undefined)
  }, [])

  const openModal = useCallback((user?: UserDTO) => {
    setSelected(user)
    setIsEdit(Boolean(user))
    setIsModalOpen(true)
  }, [])

  const submit = useCallback(async (values: UserFormValues) => {
    try {
      if (isEdit && selected) {
        await edit.mutateAsync({
          id: selected.id,
          name: values.name,
          login: values.login,
          roleId: values.roleId,
          active: values.active,
          projectIds: values.projectIds,
          ...(values.password ? { password: values.password } : {}),
        })
        toast.success(t('toast.updated'))
      }
      else {
        await create.mutateAsync({
          name: values.name,
          login: values.login,
          password: values.password,
          roleId: values.roleId,
          active: values.active,
          projectIds: values.projectIds,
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

  return <UsersPageContext value={value}>{children}</UsersPageContext>
}

export function useUsersPage() {
  const ctx = use(UsersPageContext)
  if (!ctx) throw new Error('useUsersPage must be used within UsersPageProvider')
  return ctx
}
