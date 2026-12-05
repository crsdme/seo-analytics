import { MoreHorizontal } from 'lucide-react'
import { Fragment, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui'
import { useAuth } from '@/contexts/AuthContext'
import { hasPermission } from '@/utils/helpers/permission'
import { cn } from '@/utils/lib/utils'

export interface TableAction {
  permission: string | string[]
  onClick?: () => void | Promise<void>
  label: string
  icon?: React.ReactNode
  isDestructive?: boolean
  isConfirm?: boolean
  confirmTitle?: string
  confirmDescription?: string
  confirmLabel?: string
  type?: 'button' | 'link'
  link?: string
  openInNewTab?: boolean
  disabled?: boolean
}

export function TableActionDropdown({ actions }: { actions?: TableAction[] }) {
  const [confirmAction, setConfirmAction] = useState<TableAction | null>(null)
  const { t } = useTranslation()
  const { user } = useAuth()
  const permissions = user?.permissions ?? []

  const visibleActions = useMemo(
    () => (actions ?? []).filter(action => hasPermission(permissions, action.permission)),
    [actions, permissions],
  )

  if (visibleActions.length === 0)
    return null

  const handleConfirm = async () => {
    if (!confirmAction)
      return
    try {
      await confirmAction.onClick?.()
      if (confirmAction.type === 'link' && confirmAction.link && confirmAction.openInNewTab) {
        window.open(confirmAction.link, '_blank', 'noopener,noreferrer')
      }
    }
    finally {
      setConfirmAction(null)
    }
  }

  return (
    <div className="flex items-center gap-2">
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button variant="ghost" size="icon" type="button">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          }
        />

        <DropdownMenuContent align="end" className="min-w-52">
          {visibleActions.map((action, index) => (
            <Fragment key={`${Array.isArray(action.permission) ? action.permission.join('|') : action.permission}-${action.label}`}>
              {action.isDestructive && index > 0 && <DropdownMenuSeparator />}
              <MenuItem action={action} onRequestConfirm={() => setConfirmAction(action)} />
            </Fragment>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog
        open={!!confirmAction}
        onOpenChange={(open) => {
          if (!open)
            setConfirmAction(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmAction?.confirmTitle
                ?? (confirmAction?.isDestructive
                  ? t('component.tableActionDropdown.deleteTitle')
                  : t('component.tableActionDropdown.confirmTitle'))}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmAction?.confirmDescription
                ?? (confirmAction?.isDestructive
                  ? t('component.tableActionDropdown.deleteDescription')
                  : t('component.tableActionDropdown.confirmDescription'))}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>
              {t('component.tableActionDropdown.cancel')}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => void handleConfirm()}
              className={cn(
                confirmAction?.isDestructive
                && 'bg-destructive text-white hover:bg-destructive/70 focus-visible:ring-destructive/20 dark:focus-visible:ring-destructive/40',
              )}
            >
              {confirmAction?.confirmLabel
                ?? (confirmAction?.isDestructive
                  ? t('component.tableActionDropdown.delete')
                  : t('component.tableActionDropdown.confirm'))}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

function MenuItem({
  action,
  onRequestConfirm,
}: {
  action: TableAction
  onRequestConfirm: () => void
}) {
  const Content = (
    <>
      {action.icon}
      <span>{action.label}</span>
    </>
  )
  const variant = action.isDestructive ? 'destructive' as const : 'default' as const

  if (!action.isConfirm) {
    if (action.type === 'link' && action.link) {
      return (
        <DropdownMenuItem
          variant={variant}
          className="gap-2"
          render={
            <Link
              to={action.link}
              target={action.openInNewTab ? '_blank' : undefined}
              rel={action.openInNewTab ? 'noopener noreferrer' : undefined}
              onClick={() => void action.onClick?.()}
            />
          }
        >
          {Content}
        </DropdownMenuItem>
      )
    }
    return (
      <DropdownMenuItem
        variant={variant}
        className="gap-2"
        disabled={action.disabled}
        onClick={() => {
          if (action.disabled) return
          void action.onClick?.()
        }}
      >
        {Content}
      </DropdownMenuItem>
    )
  }

  return (
    <DropdownMenuItem
      variant={variant}
      className="gap-2"
      disabled={action.disabled}
      onClick={() => {
        if (action.disabled) return
        onRequestConfirm()
      }}
    >
      {Content}
    </DropdownMenuItem>
  )
}
