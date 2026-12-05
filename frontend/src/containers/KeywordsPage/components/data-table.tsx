import { flexRender } from '@tanstack/react-table'
import { getCoreRowModel, useLegacyTable } from '@tanstack/react-table/legacy'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { downloadKeywordsWorkbook, useKeywords } from '@/api/hooks/keyword'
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
import { useKeywordsPage } from '../context'
import { useColumns } from './columns'
import { DataTableFilters, type KeywordListFilters } from './data-table-filters'

function toSortParam(sorting: Array<{ id: string, desc: boolean }>) {
  if (!sorting.length) return undefined
  return sorting.map(s => `${s.id}:${s.desc ? 'desc' : 'asc'}`).join(',')
}

export function DataTable() {
  const { t } = useTranslation()
  const { removeEntities } = useKeywordsPage()
  const { projectId } = useActiveProject()
  const [columnVisibility, setColumnVisibility] = useState({})
  const [rowSelection, setRowSelection] = useState({})

  const {
    pagination,
    setPagination,
    sorting,
    setSorting,
    filters,
    setFilters,
  } = useListQueryState<KeywordListFilters>({
    defaults: {
      filters: {
        search: '',
        segmentId: undefined,
        withoutSegment: undefined,
        locale: undefined,
        unattached: undefined,
      },
      pagination: { current: 1, pageSize: 20 },
    },
    readFilters: params => ({
      search: params.get('search') ?? '',
      segmentId: params.get('segmentId') || undefined,
      withoutSegment: params.get('withoutSegment') === 'true' ? true : undefined,
      locale: params.get('locale') || undefined,
      unattached: params.get('unattached') === 'true' ? true : undefined,
    }),
    writeFilters: (params, next) => {
      params.set('search', next.search ?? '')
      params.set('segmentId', next.segmentId ?? '')
      params.set('withoutSegment', next.withoutSegment ? 'true' : '')
      params.set('locale', next.locale ?? '')
      params.set('unattached', next.unattached ? 'true' : '')
    },
  })

  const query = useKeywords({
    page: pagination.current,
    limit: pagination.pageSize,
    sort: toSortParam(sorting),
    search: filters.search || undefined,
    projectId,
    segmentId: filters.segmentId,
    withoutSegment: filters.withoutSegment,
    locale: filters.locale,
    unattached: filters.unattached,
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

  const handleBulkExport = async () => {
    try {
      await downloadKeywordsWorkbook({
        projectId,
        search: filters.search || undefined,
        segmentId: filters.segmentId,
        withoutSegment: filters.withoutSegment,
        locale: filters.locale,
        unattached: filters.unattached,
        sort: toSortParam(sorting),
        ids: selectedIds,
      })
      toast.success(t('page.keywords.exportDone'))
    }
    catch {
      toast.error(t('toast.error'))
    }
  }

  const showSkeleton = query.isLoading || query.isFetching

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
            removePermission="keyword.remove"
            onExport={() => void handleBulkExport()}
            exportPermission="keyword.get"
          />
          <ColumnVisibilityMenu table={table} tableId="keywords" />
        </div>
      </div>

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
