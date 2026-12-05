import { Plus } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { PermissionGate } from '@/components'
import {
  Button,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui'
import { useUserRolesPage } from '../context'
import { UserRoleForm } from './form'

export function ActionBar() {
  const { t } = useTranslation()
  const { isModalOpen, isEdit, isSubmitting, openModal, closeModal } = useUserRolesPage()

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t('page.userRoles.title')}</h1>
        <p className="text-muted-foreground">{t('page.userRoles.description')}</p>
      </div>
      <PermissionGate permission={['user-role.create', 'user-role.edit']}>
        <Sheet
          open={isModalOpen}
          onOpenChange={(open) => {
            if (!open) closeModal()
          }}
        >
          <PermissionGate permission="user-role.create">
            <Button onClick={() => openModal()} disabled={isSubmitting}>
              <Plus />
              {t('page.userRoles.create')}
            </Button>
          </PermissionGate>
          <SheetContent className="w-full overflow-y-auto sm:max-w-xl" side="right">
            <SheetHeader>
              <SheetTitle>
                {isEdit
                  ? t('page.userRoles.form.editTitle')
                  : t('page.userRoles.form.createTitle')}
              </SheetTitle>
              <SheetDescription>
                {isEdit
                  ? t('page.userRoles.form.editDescription')
                  : t('page.userRoles.form.createDescription')}
              </SheetDescription>
            </SheetHeader>
            <UserRoleForm />
          </SheetContent>
        </Sheet>
      </PermissionGate>
    </div>
  )
}
