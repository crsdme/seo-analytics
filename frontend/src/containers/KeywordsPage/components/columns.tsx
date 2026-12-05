import type { KeywordDTO } from '@seo/shared'
import { legacyCreateColumnHelper } from '@tanstack/react-table/legacy'
import {
  ArrowDown,
  ArrowUp,
  ChevronsUpDown,
  Copy,
  Link2,
  Pencil,
  Trash,
} from 'lucide-react'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

import { TableActionDropdown } from '@/components'
import { Button, Checkbox, ColorBadge } from '@/components/ui'
import { useKeywordsPage } from '../context'

const sortIcons = { asc: ArrowUp, desc: ArrowDown }
const columnHelper = legacyCreateColumnHelper<KeywordDTO>()

export function useColumns() {
  const { t } = useTranslation()
  const { isSubmitting, openModal, openAttach, removeEntities } = useKeywordsPage()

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
      columnHelper.accessor('phrase', {
        id: 'phrase',
        meta: { title: t('page.keywords.columns.phrase'), defaultVisible: true },
        header: ({ column }) => sortHeader(column, t('page.keywords.columns.phrase')),
      }),
      columnHelper.accessor('frequency', {
        id: 'frequency',
        meta: { title: t('page.keywords.columns.frequency'), defaultVisible: true },
        header: ({ column }) => sortHeader(column, t('page.keywords.columns.frequency')),
        cell: ({ getValue }) => getValue() ?? '—',
      }),
      columnHelper.accessor(row => row.segments, {
        id: 'segments',
        meta: { title: t('page.keywords.columns.segment'), defaultVisible: true },
        enableSorting: false,
        header: t('page.keywords.columns.segment'),
        cell: ({ getValue }) => {
          const segments = getValue()
          if (!segments.length) return <span className="text-muted-foreground">—</span>
          return (
            <div className="flex flex-wrap gap-1">
              {segments.map(segment => (
                <ColorBadge key={segment.id} color={segment.color ?? '#64748b'}>
                  {segment.name}
                </ColorBadge>
              ))}
            </div>
          )
        },
      }),
      columnHelper.accessor('locale', {
        id: 'locale',
        meta: { title: t('page.keywords.columns.locale'), defaultVisible: false },
        header: ({ column }) => sortHeader(column, t('page.keywords.columns.locale')),
        cell: ({ getValue }) => getValue() || '—',
      }),
      columnHelper.accessor('priority', {
        id: 'priority',
        meta: { title: t('page.keywords.columns.priority'), defaultVisible: false },
        header: ({ column }) => sortHeader(column, t('page.keywords.columns.priority')),
      }),
      columnHelper.accessor('pageCount', {
        id: 'pageCount',
        meta: { title: t('page.keywords.columns.pages'), defaultVisible: true },
        enableSorting: false,
        header: t('page.keywords.columns.pages'),
        cell: ({ getValue }) => getValue() ?? 0,
      }),
      columnHelper.accessor('projectName', {
        id: 'projectName',
        meta: { title: t('page.keywords.columns.project'), defaultVisible: true },
        enableSorting: false,
        header: t('page.keywords.columns.project'),
        cell: ({ getValue }) => getValue() || '—',
      }),
      columnHelper.accessor('createdAt', {
        id: 'createdAt',
        meta: { title: t('table.createdAt'), defaultVisible: false },
        header: ({ column }) => sortHeader(column, t('table.createdAt')),
        cell: ({ getValue }) => (
          <span className="text-muted-foreground">
            {new Date(getValue()).toLocaleString()}
          </span>
        ),
      }),
      columnHelper.accessor('updatedAt', {
        id: 'updatedAt',
        meta: { title: t('table.updatedAt'), defaultVisible: false },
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
                  permission: ['other.admin', 'keyword.get'],
                  onClick: async () => navigator.clipboard.writeText(item.id),
                  label: t('table.copy'),
                  icon: <Copy className="h-4 w-4" />,
                },
                {
                  permission: 'keyword.edit',
                  onClick: () => openAttach(item),
                  label: t('page.keywords.attach'),
                  icon: <Link2 className="h-4 w-4" />,
                },
                {
                  permission: 'keyword.edit',
                  onClick: () => openModal(item),
                  label: t('table.edit'),
                  icon: <Pencil className="h-4 w-4" />,
                },
                {
                  permission: 'keyword.remove',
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
  }, [isSubmitting, openAttach, openModal, removeEntities, t])
}
