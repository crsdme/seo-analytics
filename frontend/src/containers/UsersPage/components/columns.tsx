import type { UserDTO } from '@seo/shared'
import { legacyCreateColumnHelper } from '@tanstack/react-table/legacy'
import {
  ArrowDown,
  ArrowUp,
  ChevronsUpDown,
  Copy,
  Pencil,
  Trash,
} from 'lucide-react'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

import { TableActionDropdown } from '@/components'
import { Badge, Button, Checkbox } from '@/components/ui'
import { useUsersPage } from '../context'

const sortIcons = { asc: ArrowUp, desc: ArrowDown }
const columnHelper = legacyCreateColumnHelper<UserDTO>()

export function useColumns() {
  const { t } = useTranslation()
  const { isSubmitting, openModal, removeEntities } = useUsersPage()

  return useMemo(() => {
    function sortHeader(column: { getIsSorted: () => false | 'asc' | 'desc'; toggleSorting: () => void }, label: string) {
      const sorted = column.getIsSorted()
      const Icon = sorted ? sortIcons[sorted] : ChevronsUpDown

      return (
        <Button
          disabled={isSubmitting}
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
      columnHelper.display({
        id: 'select',
        size: 35,
        meta: { title: 'Select', defaultVisible: true },
        enableHiding: false,
        enableSorting: false,
        header: ({ table }) => (
          <Checkbox
            checked={table.getIsAllPageRowsSelected()}
            onCheckedChange={value => table.toggleAllPageRowsSelected(!!value)}
            aria-label="Select all"
          />
        ),
        cell: ({ row }) => (
          <Checkbox
            checked={row.getIsSelected()}
            onCheckedChange={value => row.toggleSelected(!!value)}
            aria-label="Select row"
          />
        ),
      }),
      columnHelper.accessor('name', {
        id: 'name',
        meta: { title: t('page.users.columns.name'), defaultVisible: true },
        header: ({ column }) => sortHeader(column, t('page.users.columns.name')),
      }),
      columnHelper.accessor('login', {
        id: 'login',
        meta: { title: t('page.users.columns.login'), defaultVisible: true },
        header: ({ column }) => sortHeader(column, t('page.users.columns.login')),
        cell: ({ getValue }) => <Badge variant="outline">{getValue()}</Badge>,
      }),
      columnHelper.accessor('roleName', {
        id: 'roleName',
        meta: { title: t('page.users.columns.role'), defaultVisible: true },
        header: ({ column }) => sortHeader(column, t('page.users.columns.role')),
        cell: ({ getValue }) => getValue() || '—',
      }),
      columnHelper.accessor('projects', {
        id: 'projects',
        meta: { title: t('page.users.columns.projects'), defaultVisible: true },
        enableSorting: false,
        header: t('page.users.columns.projects'),
        cell: ({ getValue }) => {
          const projects = getValue()
          if (!projects.length) return '—'
          if (projects.length <= 2) return projects.map(p => p.name).join(', ')
          return t('page.users.columns.projectsCount', { count: projects.length })
        },
      }),
      columnHelper.accessor('active', {
        id: 'active',
        meta: { title: t('page.users.columns.active'), defaultVisible: true },
        header: ({ column }) => sortHeader(column, t('page.users.columns.active')),
        cell: ({ getValue }) => (
          <Badge variant={getValue() ? 'secondary' : 'destructive'}>
            {getValue() ? t('form.active') : '—'}
          </Badge>
        ),
      }),
      columnHelper.accessor('createdAt', {
        id: 'createdAt',
        meta: { title: t('table.createdAt'), defaultVisible: true },
        header: ({ column }) => sortHeader(column, t('table.createdAt')),
        cell: ({ getValue }) => (
          <span className="text-muted-foreground">
            {new Date(getValue()).toLocaleString()}
          </span>
        ),
      }),
      columnHelper.accessor('updatedAt', {
        id: 'updatedAt',
        meta: { title: t('table.updatedAt'), defaultVisible: true },
        header: ({ column }) => sortHeader(column, t('table.updatedAt')),
        cell: ({ getValue }) => (
          <span className="text-muted-foreground">
            {new Date(getValue()).toLocaleString()}
          </span>
        ),
      }),
      columnHelper.display({
        id: 'action',
        size: 85,
        meta: { title: t('table.actions'), defaultVisible: true },
        enableHiding: false,
        cell: ({ row }) => {
          const item = row.original
          return (
            <TableActionDropdown
              actions={[
                {
                  permission: ['other.admin', 'user.get'],
                  onClick: async () => navigator.clipboard.writeText(item.id),
                  label: t('table.copy'),
                  icon: <Copy className="h-4 w-4" />,
                },
                {
                  permission: 'user.edit',
                  onClick: () => openModal(item),
                  label: t('table.edit'),
                  icon: <Pencil className="h-4 w-4" />,
                },
                {
                  permission: 'user.remove',
                  onClick: () => removeEntities([item.id]),
                  label: t('table.delete'),
                  icon: <Trash className="h-4 w-4" />,
                  isDestructive: true,
                  isConfirm: true,
                },
              ]}
            />
          )
        },
      }),
    ]
  }, [isSubmitting, openModal, removeEntities, t])
}
