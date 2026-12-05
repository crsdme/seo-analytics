import type { LanguageDTO } from '@seo/shared'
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
import { Badge, Button } from '@/components/ui'
import { useLanguagesPage } from '../context'

const sortIcons = { asc: ArrowUp, desc: ArrowDown }
const columnHelper = legacyCreateColumnHelper<LanguageDTO>()

export function useColumns() {
  const { t } = useTranslation()
  const { isSubmitting, openModal, removeEntities } = useLanguagesPage()

  return useMemo(() => {
    function sortHeader(column: { getIsSorted: () => false | 'asc' | 'desc', toggleSorting: () => void }, label: string) {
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
      columnHelper.accessor('name', {
        id: 'name',
        meta: { title: t('page.languages.columns.name'), defaultVisible: true },
        header: ({ column }) => sortHeader(column, t('page.languages.columns.name')),
      }),
      columnHelper.accessor('code', {
        id: 'code',
        meta: { title: t('page.languages.columns.code'), defaultVisible: true },
        header: ({ column }) => sortHeader(column, t('page.languages.columns.code')),
        cell: ({ getValue }) => <Badge variant="outline">{getValue()}</Badge>,
      }),
      columnHelper.accessor('priority', {
        id: 'priority',
        meta: { title: t('page.languages.columns.priority'), defaultVisible: true },
        header: ({ column }) => sortHeader(column, t('page.languages.columns.priority')),
      }),
      columnHelper.accessor('active', {
        id: 'active',
        meta: { title: t('page.languages.columns.active'), defaultVisible: true },
        header: ({ column }) => sortHeader(column, t('page.languages.columns.active')),
        cell: ({ getValue }) => (getValue() ? t('form.yes') : t('form.no')),
      }),
      columnHelper.accessor('main', {
        id: 'main',
        meta: { title: t('page.languages.columns.main'), defaultVisible: true },
        header: ({ column }) => sortHeader(column, t('page.languages.columns.main')),
        cell: ({ getValue }) => (getValue() ? t('form.yes') : t('form.no')),
      }),
      columnHelper.accessor('createdAt', {
        id: 'createdAt',
        meta: { title: t('table.createdAt'), defaultVisible: true },
        header: ({ column }) => sortHeader(column, t('table.createdAt')),
        cell: ({ getValue }) => new Date(getValue()).toLocaleString(),
      }),
      columnHelper.accessor('updatedAt', {
        id: 'updatedAt',
        meta: { title: t('table.updatedAt'), defaultVisible: true },
        header: ({ column }) => sortHeader(column, t('table.updatedAt')),
        cell: ({ getValue }) => new Date(getValue()).toLocaleString(),
      }),
      columnHelper.display({
        id: 'action',
        meta: { title: t('table.actions'), defaultVisible: true },
        enableHiding: false,
        enableSorting: false,
        cell: ({ row }) => {
          const item = row.original
          return (
            <TableActionDropdown
              actions={[
                {
                  permission: 'other.admin',
                  onClick: async () => navigator.clipboard.writeText(item.id),
                  label: t('table.copy'),
                  icon: <Copy className="h-4 w-4" />,
                },
                {
                  permission: 'language.edit',
                  onClick: () => openModal(item),
                  label: t('table.edit'),
                  icon: <Pencil className="h-4 w-4" />,
                },
                {
                  permission: 'language.remove',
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
