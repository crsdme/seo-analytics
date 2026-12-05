import { ClipboardList, Copy, Download, MoreVertical, Printer, Trash } from 'lucide-react'
import type { ReactNode } from 'react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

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
  DropdownMenuTrigger,
} from '@/components/ui'
import { useAuth } from '@/contexts/AuthContext'
import { hasPermission } from '@/utils/helpers/permission'
import { cn } from '@/utils/lib/utils'

export type SelectionExtraAction = {
  label: string
  onClick: () => void | Promise<void>
  permission?: string | string[]
  icon?: ReactNode
}

interface SelectionDropdownProps {
  selectedCount: number
  onRemove?: () => void | Promise<void>
  removePermission?: string | string[]
  onCopy?: () => void
  copyPermission?: string | string[]
  onDuplicate?: () => void
  duplicatePermission?: string | string[]
  onExport?: () => void
  exportPermission?: string | string[]
  onPrint?: () => void
  printPermission?: string | string[]
  onCheck?: () => void | Promise<void>
  checkPermission?: string | string[]
  checkLabel?: string
  extraActions?: SelectionExtraAction[]
}

export function TableSelectionDropdown({
  selectedCount,
  onRemove,
  removePermission,
  onCopy,
  copyPermission,
  onDuplicate,
  duplicatePermission,
  onExport,
  exportPermission,
  onPrint,
  printPermission,
  onCheck,
  checkPermission,
  checkLabel,
  extraActions = [],
}: SelectionDropdownProps) {
  const { t } = useTranslation()
  const { user } = useAuth()
  const permissions = user?.permissions ?? []
  const [isConfirmOpen, setIsConfirmOpen] = useState(false)

  const canCopy = !!onCopy && (!copyPermission || hasPermission(permissions, copyPermission))
  const canDuplicate = !!onDuplicate && (!duplicatePermission || hasPermission(permissions, duplicatePermission))
  const canExport = !!onExport && (!exportPermission || hasPermission(permissions, exportPermission))
  const canRemove = !!onRemove && (!removePermission || hasPermission(permissions, removePermission))
  const canPrint = !!onPrint && (!printPermission || hasPermission(permissions, printPermission))
  const canCheck = !!onCheck && (!checkPermission || hasPermission(permissions, checkPermission))

  const visibleExtraActions = useMemo(
    () => extraActions.filter(action =>
      !action.permission || hasPermission(permissions, action.permission),
    ),
    [extraActions, permissions],
  )

  const hasActions = useMemo(
    () => canCopy || canDuplicate || canExport || canRemove || canPrint || canCheck || visibleExtraActions.length > 0,
    [canCopy, canDuplicate, canExport, canRemove, canPrint, canCheck, visibleExtraActions.length],
  )

  if (selectedCount === 0 || !hasActions)
    return null

  const handleConfirmRemove = async () => {
    try {
      await onRemove?.()
    }
    finally {
      setIsConfirmOpen(false)
    }
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button variant="outline" className="flex items-center gap-2">
              <MoreVertical className="h-5 w-5" />
              <span>{t('component.tableSelection.selected', { count: selectedCount })}</span>
            </Button>
          }
        />

        <DropdownMenuContent align="end" className="min-w-56">
          {canCheck && (
            <DropdownMenuItem onClick={() => void onCheck?.()}>
              <ClipboardList className="h-4 w-4" />
              {checkLabel ?? t('component.tableSelection.check')}
            </DropdownMenuItem>
          )}

          {visibleExtraActions.map(action => (
            <DropdownMenuItem
              key={action.label}
              onClick={() => void action.onClick()}
            >
              {action.icon}
              {action.label}
            </DropdownMenuItem>
          ))}

          {canCopy && (
            <DropdownMenuItem onClick={onCopy}>
              <Copy className="h-4 w-4" />
              {t('component.tableSelection.copyToClipboard')}
            </DropdownMenuItem>
          )}

          {canDuplicate && (
            <DropdownMenuItem onClick={onDuplicate}>
              <ClipboardList className="h-4 w-4" />
              {t('component.tableSelection.duplicate')}
            </DropdownMenuItem>
          )}

          {canExport && (
            <DropdownMenuItem onClick={onExport}>
              <Download className="h-4 w-4" />
              {t('component.tableSelection.downloadCSV')}
            </DropdownMenuItem>
          )}

          {canRemove && (
            <DropdownMenuItem
              variant="destructive"
              onClick={() => setIsConfirmOpen(true)}
            >
              <Trash className="h-4 w-4" />
              {t('component.tableSelection.delete')}
            </DropdownMenuItem>
          )}

          {canPrint && (
            <DropdownMenuItem onClick={onPrint}>
              <Printer className="h-4 w-4" />
              {t('component.tableSelection.print')}
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {canRemove && (
        <AlertDialog
          open={isConfirmOpen}
          onOpenChange={(open) => {
            if (!open)
              setIsConfirmOpen(false)
          }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {t('component.tableSelection.deleteTitle')}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {t('component.tableSelection.deleteDescription')}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>
                {t('component.tableSelection.cancel')}
              </AlertDialogCancel>
              <AlertDialogAction
                onClick={() => void handleConfirmRemove()}
                className={cn(
                  'bg-destructive text-white hover:bg-destructive/70',
                  'focus-visible:ring-destructive/20 dark:focus-visible:ring-destructive/40',
                )}
              >
                {t('component.tableSelection.delete')}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </>
  )
}
