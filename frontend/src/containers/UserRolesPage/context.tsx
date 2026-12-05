import {
  createContext,
  use,
  useCallback,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { AuthPermission, UserRoleDTO } from '@seo/shared'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import {
  useCreateUserRole,
  useEditUserRole,
  useRemoveUserRole,
} from '@/api/hooks/user-role'

export type UserRoleFormValues = {
  name: string
  permissions: AuthPermission[]
  active: boolean
}

type UserRolesPageContextValue = {
  isModalOpen: boolean
  isEdit: boolean
  selected: UserRoleDTO | undefined
  isSubmitting: boolean
  openModal: (role?: UserRoleDTO) => void
  closeModal: () => void
  submit: (values: UserRoleFormValues) => Promise<void>
  removeEntities: (ids: string[]) => Promise<void>
}

const UserRolesPageContext = createContext<UserRolesPageContextValue | null>(null)

export function UserRolesPageProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isEdit, setIsEdit] = useState(false)
  const [selected, setSelected] = useState<UserRoleDTO | undefined>()
  const create = useCreateUserRole()
  const edit = useEditUserRole()
  const remove = useRemoveUserRole()

  const closeModal = useCallback(() => {
    setIsModalOpen(false)
    setIsEdit(false)
    setSelected(undefined)
  }, [])

  const openModal = useCallback((role?: UserRoleDTO) => {
    setSelected(role)
    setIsEdit(Boolean(role))
    setIsModalOpen(true)
  }, [])

  const submit = useCallback(async (values: UserRoleFormValues) => {
    try {
      if (isEdit && selected) {
        await edit.mutateAsync({
          id: selected.id,
          name: values.name,
          permissions: values.permissions,
          active: values.active,
        })
        toast.success(t('toast.updated'))
      }
      else {
        await create.mutateAsync({
          name: values.name,
          permissions: values.permissions,
          active: values.active,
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

  return <UserRolesPageContext value={value}>{children}</UserRolesPageContext>
}

export function useUserRolesPage() {
  const ctx = use(UserRolesPageContext)
  if (!ctx) throw new Error('useUserRolesPage must be used within UserRolesPageProvider')
  return ctx
}
