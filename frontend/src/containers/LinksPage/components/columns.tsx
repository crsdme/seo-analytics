import type { LinkDTO } from '@seo/shared'
import { legacyCreateColumnHelper } from '@tanstack/react-table/legacy'
import {
  ArrowDown,
  ArrowUp,
  ChevronsUpDown,
  ClipboardList,
  Copy,
  History,
  Pencil,
  SearchCheck,
  Trash,
} from 'lucide-react'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

import { ProjectFavicon, TableActionDropdown } from '@/components'
import { Button, Checkbox, ColorBadge, SerpIndexBadge, StatusBadge } from '@/components/ui'
import { useLinksPage } from '../context'

const sortIcons = { asc: ArrowUp, desc: ArrowDown }
const columnHelper = legacyCreateColumnHelper<LinkDTO>()

export function useColumns() {
  const { t } = useTranslation()
  const {
    isSubmitting,
    openModal,
    removeEntities,
    checkEntities,
    serpIndexEntities,
    openHistory,
  } = useLinksPage()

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
      columnHelper.accessor('projectName', {
        id: 'projectName',
        meta: { title: t('page.links.columns.project'), defaultVisible: true },
        header: ({ column }) => sortHeader(column, t('page.links.columns.project')),
        cell: ({ row }) => {
          const name = row.original.projectName
          const domain = row.original.projectDomain
          if (!name) return '—'
          return (
            <span className="inline-flex min-w-0 items-center gap-2">
              {domain
                ? <ProjectFavicon domain={domain} name={name} size="sm" />
                : null}
              <span className="truncate">{name}</span>
            </span>
          )
        },
      }),
      columnHelper.accessor('categoryName', {
        id: 'categoryName',
        meta: { title: t('page.links.columns.category'), defaultVisible: true },
        header: ({ column }) => sortHeader(column, t('page.links.columns.category')),
        cell: ({ row }) => {
          const name = row.original.categoryName
          if (!name) return '—'
          return (
            <ColorBadge color={row.original.categoryColor}>
              {name}
            </ColorBadge>
          )
        },
      }),
      columnHelper.accessor('sourceUrl', {
        id: 'sourceUrl',
        size: 360,
        meta: { title: t('page.links.columns.source'), defaultVisible: true },
        header: ({ column }) => sortHeader(column, t('page.links.columns.source')),
        cell: ({ getValue }) => {
          const url = getValue()
          return (
            <a
              href={url}
              target="_blank"
              rel="noreferrer"
              className="block max-w-[360px] truncate underline-offset-4 hover:underline"
              title={url}
            >
              {url}
            </a>
          )
        },
      }),
      columnHelper.accessor('targetUrl', {
        id: 'targetUrl',
        size: 300,
        meta: { title: t('page.links.columns.target'), defaultVisible: true },
        header: ({ column }) => sortHeader(column, t('page.links.columns.target')),
        cell: ({ getValue }) => (
          <span className="block max-w-[300px] truncate" title={getValue()}>{getValue()}</span>
        ),
      }),
      columnHelper.accessor('status', {
        id: 'status',
        meta: { title: t('page.links.columns.status'), defaultVisible: true },
        header: ({ column }) => sortHeader(column, t('page.links.columns.status')),
        cell: ({ getValue }) => <StatusBadge status={getValue()} />,
      }),
      columnHelper.accessor('isDofollow', {
        id: 'isDofollow',
        meta: { title: t('page.links.columns.rel'), defaultVisible: true },
        header: ({ column }) => sortHeader(column, t('page.links.columns.rel')),
        cell: ({ row }) => {
          const { isDofollow, foundRel } = row.original
          if (isDofollow == null) return '—'
          const extra = (foundRel ?? []).filter(r => r !== 'nofollow').join(' ')
          return (
            <span title={foundRel?.join(' ') || undefined}>
              {isDofollow ? 'dofollow' : 'nofollow'}
              {extra ? ` · ${extra}` : ''}
            </span>
          )
        },
      }),
      columnHelper.accessor('isIndexable', {
        id: 'isIndexable',
        meta: { title: t('page.links.columns.indexable'), defaultVisible: true },
        header: ({ column }) => sortHeader(column, t('page.links.columns.indexable')),
        cell: ({ getValue }) => {
          const v = getValue()
          if (v == null) return '—'
          return v ? t('page.links.indexable.yes') : t('page.links.indexable.no')
        },
      }),
      columnHelper.accessor('redirectChain', {
        id: 'redirects',
        meta: { title: t('page.links.columns.redirects'), defaultVisible: false },
        header: t('page.links.columns.redirects'),
        cell: ({ getValue }) => {
          const chain = getValue()
          if (!chain?.length) return '—'
          const title = chain.map(h => `${h.status} ${h.url}`).join('\n')
          return <span title={title}>{chain.length}</span>
        },
      }),
      columnHelper.accessor('serpIndexStatus', {
        id: 'serpIndexStatus',
        meta: { title: t('page.links.columns.serpIndex'), defaultVisible: true },
        header: ({ column }) => sortHeader(column, t('page.links.columns.serpIndex')),
        cell: ({ getValue }) => {
          const v = getValue()
          if (!v) return '—'
          return <SerpIndexBadge status={v} />
        },
      }),
      columnHelper.accessor('checkInterval', {
        id: 'checkInterval',
        meta: { title: t('page.links.columns.interval'), defaultVisible: true },
        header: ({ column }) => sortHeader(column, t('page.links.columns.interval')),
        cell: ({ getValue }) => t(`page.links.interval.${getValue()}`),
      }),
      columnHelper.accessor('lastCheckedAt', {
        id: 'lastCheckedAt',
        meta: { title: t('page.links.columns.lastCheckedAt'), defaultVisible: false },
        header: ({ column }) => sortHeader(column, t('page.links.columns.lastCheckedAt')),
        cell: ({ getValue }) => {
          const value = getValue()
          return (
            <span className="text-muted-foreground">
              {value ? new Date(value).toLocaleString() : '—'}
            </span>
          )
        },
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
                  permission: ['other.admin', 'link.get'],
                  onClick: async () => navigator.clipboard.writeText(item.id),
                  label: t('table.copy'),
                  icon: <Copy className="h-4 w-4" />,
                },
                {
                  permission: 'link.get',
                  onClick: () => openHistory(item),
                  label: t('page.links.history.open'),
                  icon: <History className="h-4 w-4" />,
                },
                {
                  permission: 'link.check',
                  onClick: () => checkEntities([item.id]),
                  label: t('page.links.check'),
                  icon: <ClipboardList className="h-4 w-4" />,
                },
                {
                  permission: 'link.check',
                  onClick: () => serpIndexEntities([item.id]),
                  label: t('page.links.serpCheck'),
                  icon: <SearchCheck className="h-4 w-4" />,
                },
                {
                  permission: 'link.edit',
                  onClick: () => openModal(item),
                  label: t('table.edit'),
                  icon: <Pencil className="h-4 w-4" />,
                },
                {
                  permission: 'link.remove',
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
  }, [checkEntities, isSubmitting, openHistory, openModal, removeEntities, serpIndexEntities, t])
}
