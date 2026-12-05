import { flexRender } from '@tanstack/react-table'
import { getCoreRowModel, useLegacyTable } from '@tanstack/react-table/legacy'
import { Archive, FilePlus2, FolderTree, RotateCcw } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { toApiError } from '@/api/errors'
import { useGenerateDriveTemplates } from '@/api/hooks/drive'
import { useGoogleStatus } from '@/api/hooks/google-integration'
import {
  useArchiveSitePages,
  useRestoreSitePages,
  useSitePages,
} from '@/api/hooks/site-page'
import {
  ActiveProjectEmptyState,
  ColumnVisibilityMenu,
  TablePagination,
  TableSelectionDropdown,
} from '@/components'
import {
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui'
import { useActiveProject } from '@/contexts/ActiveProjectContext'
import { useListQueryState } from '@/utils/hooks'
import { useSitePagesPage } from '../context'
import { AssignGroupsDialog } from './assign-groups-dialog'
import { useColumns } from './columns'
import { DataTableFilters, type SitePageListFilters } from './data-table-filters'

function toSortParam(sorting: Array<{ id: string, desc: boolean }>) {
  if (!sorting.length) return undefined
  return sorting.map(s => `${s.id}:${s.desc ? 'desc' : 'asc'}`).join(',')
}

export function DataTable() {
  const { t } = useTranslation()
  const { removeEntities, auditEntities } = useSitePagesPage()
  const { projectId } = useActiveProject()
  const archive = useArchiveSitePages()
  const restore = useRestoreSitePages()
  const generate = useGenerateDriveTemplates()
  const google = useGoogleStatus()
  const [columnVisibility, setColumnVisibility] = useState({})
  const [rowSelection, setRowSelection] = useState({})
  const [assignOpen, setAssignOpen] = useState(false)

  const {
    pagination,
    setPagination,
    sorting,
    setSorting,
    filters,
    setFilters,
  } = useListQueryState<SitePageListFilters>({
    defaults: {
      filters: { archived: 'active' },
      pagination: { current: 1, pageSize: 20 },
    },
    readFilters: params => ({
      search: params.get('search') ?? '',
      groupId: params.get('groupId') || undefined,
      withoutGroup: params.get('withoutGroup') === 'true' ? true : undefined,
      neverAudited: params.get('neverAudited') === 'true' ? true : undefined,
      archived: (params.get('archived') as SitePageListFilters['archived']) || 'active',
    }),
    writeFilters: (params, next) => {
      params.set('search', next.search ?? '')
      params.set('groupId', next.groupId ?? '')
      params.set('withoutGroup', next.withoutGroup ? 'true' : '')
      params.set('neverAudited', next.neverAudited ? 'true' : '')
      params.set('archived', next.archived ?? 'active')
    },
  })

  const query = useSitePages({
    page: pagination.current,
    limit: pagination.pageSize,
    sort: toSortParam(sorting),
    search: filters.search || undefined,
    projectId,
    groupId: filters.groupId,
    withoutGroup: filters.withoutGroup,
    neverAudited: filters.neverAudited,
    archived: filters.archived,
  })

  const items = query.data?.items ?? []
  const total = query.data?.meta.total ?? 0
  const totalPages = query.data?.meta.totalPages ?? 1
  const columns = useColumns()

  const table = useLegacyTable({
    data: items,
    columns: columns as never,
    getCoreRowModel: getCoreRowModel(),
    getRowId: row => row.id,
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: setRowSelection,
    onSortingChange: setSorting,
    manualSorting: true,
    enableSortingRemoval: true,
    state: {
      sorting,
      columnVisibility,
      rowSelection,
      pagination: {
        pageIndex: pagination.current - 1,
        pageSize: pagination.pageSize,
      },
    },
  })

  const selectedIds = useMemo(() => Object.keys(rowSelection), [rowSelection])

  const handleBulkRemove = async () => {
    await removeEntities(selectedIds)
    setRowSelection({})
  }

  const handleBulkAudit = async () => {
    await auditEntities(selectedIds)
  }

  async function handleBulkGenerate() {
    if (!projectId || selectedIds.length === 0) return
    if (!google.data?.hasSheetsWrite) {
      toast.error(t('page.documents.generateNeedSheetsWrite'))
      return
    }
    try {
      const result = await generate.mutateAsync({
        projectId,
        sitePageIds: selectedIds.slice(0, 100),
      })
      toast.success(
        t('page.documents.generateDone', {
          docs: result.textDocsCreated,
          skipped: result.textDocsSkipped,
          rows: result.metaRowsUpserted,
        }),
      )
    }
    catch (err) {
      toast.error(toApiError(err).message || t('toast.error'))
    }
    setRowSelection({})
  }

  const handleBulkArchive = async () => {
    try {
      const result = await archive.mutateAsync(selectedIds)
      toast.success(t('page.sitePages.archivedCount', { count: result.archived }))
      setRowSelection({})
    }
    catch {
      toast.error(t('toast.error'))
    }
  }

  const handleBulkRestore = async () => {
    try {
      const result = await restore.mutateAsync(selectedIds)
      toast.success(t('page.sitePages.restoredCount', { count: result.restored }))
      setRowSelection({})
    }
    catch {
      toast.error(t('toast.error'))
    }
  }

  const showSkeleton = query.isLoading || query.isFetching
  const projectIdForAssign = projectId
    || items.find(i => selectedIds.includes(i.id))?.projectId

  if (!projectId) {
    return (
      <div className="mt-4">
        <ActiveProjectEmptyState />
      </div>
    )
  }

  return (
    <div className="mt-6 space-y-2">
      <div className="flex w-full flex-wrap items-start justify-between gap-2 py-2 max-md:flex-col">
        <DataTableFilters
          projectId={projectId}
          filters={filters}
          setFilters={setFilters}
        />
        <div className="flex gap-2">
          <TableSelectionDropdown
            selectedCount={selectedIds.length}
            onRemove={handleBulkRemove}
            removePermission="site-page.remove"
            onCheck={handleBulkAudit}
            checkPermission="site-page.audit"
            checkLabel={t('page.sitePages.audit')}
            extraActions={[
              {
                label: t('page.documents.generateTemplates'),
                permission: 'project.edit',
                icon: <FilePlus2 className="h-4 w-4" />,
                onClick: () => void handleBulkGenerate(),
              },
              {
                label: t('page.sitePages.assignGroups'),
                permission: 'site-page.edit',
                icon: <FolderTree className="h-4 w-4" />,
                onClick: () => setAssignOpen(true),
              },
              {
                label: t('page.sitePages.archive'),
                permission: 'site-page.edit',
                icon: <Archive className="h-4 w-4" />,
                onClick: handleBulkArchive,
              },
              {
                label: t('page.sitePages.restore'),
                permission: 'site-page.edit',
                icon: <RotateCcw className="h-4 w-4" />,
                onClick: handleBulkRestore,
              },
            ]}
          />
          <ColumnVisibilityMenu table={table} tableId="site-pages" />
        </div>
      </div>

      <AssignGroupsDialog
        open={assignOpen}
        onOpenChange={setAssignOpen}
        pageIds={selectedIds}
        projectId={projectIdForAssign}
        onDone={() => setRowSelection({})}
      />

      <div className="rounded-sm border">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map(headerGroup => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map(header => (
                  <TableHead key={header.id}>
                    {flexRender(header.column.columnDef.header, header.getContext())}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {showSkeleton
              ? Array.from({ length: pagination.pageSize }).map((_, index) => (
                  <TableRow key={`skeleton-${index}`} className="animate-pulse">
                    {table.getVisibleFlatColumns().map(column => (
                      <TableCell key={`skeleton-cell-${column.id}`}>
                        <Skeleton className="h-8 w-full" />
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              : table.getRowModel().rows.length
                ? table.getRowModel().rows.map(row => (
                    <TableRow key={row.id} data-state={row.getIsSelected() && 'selected'}>
                      {row.getVisibleCells().map(cell => (
                        <TableCell key={cell.id}>
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))
                : (
                    <TableRow>
                      <TableCell colSpan={columns.length} className="h-24 text-center">
                        {t('table.noResults')}
                      </TableCell>
                    </TableRow>
                  )}
          </TableBody>
        </Table>
      </div>

      <TablePagination
        pagination={pagination}
        totalPages={totalPages}
        changePagination={setPagination}
        selectedCount={selectedIds.length}
        totalCount={total}
      />
    </div>
  )
}
