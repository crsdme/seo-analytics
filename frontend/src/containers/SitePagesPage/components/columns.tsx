import type { SitePageDTO } from '@seo/shared'
import { legacyCreateColumnHelper } from '@tanstack/react-table/legacy'
import {
  ArrowDown,
  ArrowUp,
  ChevronsUpDown,
  Copy,
  ExternalLink,
  Loader2,
  Pencil,
  ScanSearch,
  Trash,
} from 'lucide-react'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

import { useSitePageAuditPending } from '@/api/hooks/site-page'
import { ProjectFavicon, TableActionDropdown } from '@/components'
import { Badge, Button, Checkbox, ColorBadge } from '@/components/ui'
import { useSitePagesPage } from '../context'

const sortIcons = { asc: ArrowUp, desc: ArrowDown }
const columnHelper = legacyCreateColumnHelper<SitePageDTO>()

export function useColumns() {
  const { t } = useTranslation()
  const { isSubmitting, openModal, removeEntities, auditEntities } = useSitePagesPage()
  const auditPending = useSitePageAuditPending()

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
      columnHelper.accessor('path', {
        id: 'path',
        meta: { title: t('page.sitePages.columns.path'), defaultVisible: true },
        header: ({ column }) => sortHeader(column, t('page.sitePages.columns.path')),
        cell: ({ row }) => (
          <div className="min-w-0 max-w-md">
            <Link
              to={`/site-pages/${row.original.id}`}
              className="block truncate font-medium text-foreground underline-offset-4 hover:underline"
            >
              {row.original.path}
            </Link>
            <div className="truncate text-xs text-muted-foreground">{row.original.url}</div>
          </div>
        ),
      }),
      columnHelper.accessor('projectName', {
        id: 'projectName',
        meta: { title: t('page.sitePages.columns.project'), defaultVisible: true },
        header: t('page.sitePages.columns.project'),
        enableSorting: false,
        cell: ({ row }) => {
          const name = row.original.projectName
          const domain = row.original.projectDomain
          if (!name) return '—'
          return (
            <Badge variant="secondary" className="gap-1.5 font-normal">
              {domain ? <ProjectFavicon domain={domain} name={name} size="sm" /> : null}
              <span className="truncate">{name}</span>
            </Badge>
          )
        },
      }),
      columnHelper.accessor('groups', {
        id: 'groups',
        meta: { title: t('page.sitePages.columns.groups'), defaultVisible: true },
        header: t('page.sitePages.columns.groups'),
        enableSorting: false,
        cell: ({ getValue }) => {
          const groups = getValue()
          if (!groups.length) return <span className="text-muted-foreground">—</span>
          return (
            <div className="flex max-w-xs flex-wrap gap-1">
              {groups.map(group => (
                <ColorBadge key={group.id} color={group.color}>
                  {group.name}
                </ColorBadge>
              ))}
            </div>
          )
        },
      }),
      columnHelper.accessor('archivedAt', {
        id: 'archivedAt',
        meta: { title: t('page.sitePages.columns.archived'), defaultVisible: false },
        header: t('page.sitePages.columns.archived'),
        enableSorting: false,
        cell: ({ getValue }) => (
          getValue()
            ? <Badge variant="outline">{t('page.sitePages.archived')}</Badge>
            : <span className="text-muted-foreground">—</span>
        ),
      }),
      columnHelper.accessor('source', {
        id: 'source',
        meta: { title: t('page.sitePages.columns.source'), defaultVisible: true },
        header: t('page.sitePages.columns.source'),
        enableSorting: false,
        cell: ({ getValue }) => (
          <Badge variant="secondary">{t(`page.sitePages.source.${getValue()}`)}</Badge>
        ),
      }),
      columnHelper.accessor('latestTitle', {
        id: 'latestTitle',
        meta: { title: t('page.sitePages.columns.title'), defaultVisible: true },
        header: t('page.sitePages.columns.title'),
        enableSorting: false,
        cell: ({ getValue }) => (
          <span className="block max-w-xs truncate text-muted-foreground">{getValue() || '—'}</span>
        ),
      }),
      columnHelper.accessor('keywordCount', {
        id: 'keywordCount',
        meta: { title: t('page.sitePages.columns.keywords'), defaultVisible: true },
        header: t('page.sitePages.columns.keywords'),
        enableSorting: false,
        cell: ({ getValue }) => (
          <Badge variant="outline">{getValue() ?? 0}</Badge>
        ),
      }),
      columnHelper.accessor('lastAuditedAt', {
        id: 'lastAuditedAt',
        meta: { title: t('page.sitePages.columns.lastAuditedAt'), defaultVisible: true },
        header: ({ column }) => sortHeader(column, t('page.sitePages.columns.lastAuditedAt')),
        cell: ({ getValue, row }) => {
          const value = getValue()
          const status = row.original.latestHttpStatus
          const auditing = Boolean(auditPending[row.original.id])
          if (auditing) {
            return (
              <Badge variant="outline" className="gap-1.5">
                <Loader2 className="h-3 w-3 animate-spin" />
                {t('page.sitePages.auditInProgress')}
              </Badge>
            )
          }
          if (!value) {
            return <Badge variant="outline">{t('page.sitePages.auditNever')}</Badge>
          }
          return (
            <div className="flex flex-col gap-1">
              <Badge variant={status && status >= 400 ? 'destructive' : 'secondary'}>
                {status != null ? `HTTP ${status}` : t('page.sitePages.audited')}
              </Badge>
              <span className="text-xs text-muted-foreground">
                {new Date(value).toLocaleString()}
              </span>
            </div>
          )
        },
      }),
      columnHelper.display({
        id: 'action',
        size: 85,
        meta: { title: t('table.actions'), defaultVisible: true },
        enableHiding: false,
        cell: ({ row }) => {
          const item = row.original
          const auditing = Boolean(auditPending[item.id])
          return (
            <TableActionDropdown
              actions={[
                {
                  permission: 'site-page.get',
                  onClick: async () => navigator.clipboard.writeText(item.url),
                  label: t('table.copy'),
                  icon: <Copy className="h-4 w-4" />,
                },
                {
                  permission: 'site-page.get',
                  onClick: () => window.open(item.url, '_blank', 'noopener,noreferrer'),
                  label: t('page.sitePages.openUrl'),
                  icon: <ExternalLink className="h-4 w-4" />,
                },
                {
                  permission: 'site-page.audit',
                  onClick: () => auditEntities([item.id]),
                  label: auditing ? t('page.sitePages.auditInProgress') : t('page.sitePages.audit'),
                  icon: auditing
                    ? <Loader2 className="h-4 w-4 animate-spin" />
                    : <ScanSearch className="h-4 w-4" />,
                  disabled: auditing,
                },
                {
                  permission: 'site-page.edit',
                  onClick: () => openModal(item),
                  label: t('table.edit'),
                  icon: <Pencil className="h-4 w-4" />,
                },
                {
                  permission: 'site-page.remove',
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
  }, [auditEntities, auditPending, isSubmitting, openModal, removeEntities, t])
}
