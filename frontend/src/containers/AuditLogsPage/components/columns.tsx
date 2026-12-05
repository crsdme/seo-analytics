import type { AuditLogDTO } from '@seo/shared'
import { legacyCreateColumnHelper } from '@tanstack/react-table/legacy'
import {
  ArrowDown,
  ArrowUp,
  ChevronsUpDown,
  Copy,
} from 'lucide-react'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

import { TableActionDropdown } from '@/components'
import { Badge, Button } from '@/components/ui'

const sortIcons = { asc: ArrowUp, desc: ArrowDown }
const columnHelper = legacyCreateColumnHelper<AuditLogDTO>()

function formatChangeValue(value: unknown) {
  if (value === undefined) return '—'
  if (value === null) return 'null'
  if (typeof value === 'string') return value
  try {
    return JSON.stringify(value)
  }
  catch {
    return String(value)
  }
}

export function useColumns() {
  const { t } = useTranslation()

  return useMemo(() => {
    function sortHeader(column: { getIsSorted: () => false | 'asc' | 'desc', toggleSorting: () => void }, label: string) {
      const sorted = column.getIsSorted()
      const Icon = sorted ? sortIcons[sorted] : ChevronsUpDown

      return (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting()}
          className="my-2 flex items-center gap-2"
        >
          {label}
          <Icon className="w-4 h-4" />
        </Button>
      )
    }

    return [
      columnHelper.accessor('createdAt', {
        id: 'createdAt',
        meta: { title: t('table.createdAt'), defaultVisible: true },
        header: ({ column }) => sortHeader(column, t('table.createdAt')),
        cell: ({ getValue }) => new Date(getValue()).toLocaleString(),
      }),
      columnHelper.accessor('resourceType', {
        id: 'resourceType',
        meta: { title: t('page.auditLogs.columns.resourceType'), defaultVisible: true },
        header: ({ column }) => sortHeader(column, t('page.auditLogs.columns.resourceType')),
        cell: ({ getValue }) => (
          <Badge variant="outline">
            {t(`page.auditLogs.resource.${getValue()}`)}
          </Badge>
        ),
      }),
      columnHelper.accessor('action', {
        id: 'action',
        meta: { title: t('page.auditLogs.columns.action'), defaultVisible: true },
        header: ({ column }) => sortHeader(column, t('page.auditLogs.columns.action')),
        cell: ({ getValue }) => t(`page.auditLogs.action.${getValue()}`),
      }),
      columnHelper.accessor('resourceId', {
        id: 'resourceId',
        meta: { title: t('page.auditLogs.columns.resourceId'), defaultVisible: true },
        header: t('page.auditLogs.columns.resourceId'),
        cell: ({ getValue }) => (
          <span className="font-mono text-xs text-muted-foreground">{getValue()}</span>
        ),
      }),
      columnHelper.accessor('createdByName', {
        id: 'createdByName',
        meta: { title: t('page.auditLogs.columns.actor'), defaultVisible: true },
        enableSorting: false,
        header: t('page.auditLogs.columns.actor'),
        cell: ({ row }) => row.original.createdByName ?? '—',
      }),
      columnHelper.accessor('changes', {
        id: 'changes',
        meta: { title: t('page.auditLogs.columns.changes'), defaultVisible: true },
        enableSorting: false,
        header: t('page.auditLogs.columns.changes'),
        cell: ({ getValue }) => {
          const changes = getValue()
          if (!changes.length) return '—'
          return (
            <div className="max-w-md space-y-1 text-xs">
              {changes.slice(0, 4).map(change => (
                <div key={change.path} className="truncate text-muted-foreground">
                  <span className="font-medium text-foreground">{change.path}</span>
                  {': '}
                  {formatChangeValue(change.before)}
                  {' → '}
                  {formatChangeValue(change.after)}
                </div>
              ))}
              {changes.length > 4 && (
                <div className="text-muted-foreground">+{changes.length - 4}</div>
              )}
            </div>
          )
        },
      }),
      columnHelper.display({
        id: 'actionMenu',
        meta: { title: t('table.actions'), defaultVisible: true },
        enableHiding: false,
        enableSorting: false,
        cell: ({ row }) => (
          <TableActionDropdown
            actions={[
              {
                permission: 'other.admin',
                onClick: async () => navigator.clipboard.writeText(row.original.id),
                label: t('table.copy'),
                icon: <Copy className="h-4 w-4" />,
              },
            ]}
          />
        ),
      }),
    ]
  }, [t])
}
