import { flexRender } from '@tanstack/react-table'
import { getCoreRowModel, useLegacyTable } from '@tanstack/react-table/legacy'
import { SearchCheck } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { downloadLinksWorkbook, useLinks } from '@/api/hooks/link'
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
import { useLinksPage } from '../context'
import { useColumns } from './columns'
import { DataTableFilters, type LinkListFilters } from './data-table-filters'
import { HistorySheet } from './history-sheet'
import { SummaryStrip } from './summary-strip'

function toSortParam(sorting: Array<{ id: string, desc: boolean }>) {
  if (!sorting.length) return undefined
  return sorting.map(s => `${s.id}:${s.desc ? 'desc' : 'asc'}`).join(',')
}

export function DataTable() {
  const { t } = useTranslation()
  const {
    removeEntities,
    checkEntities,
    serpIndexEntities,
    historyLink,
    isHistoryOpen,
    closeHistory,
  } = useLinksPage()
  const { projectId } = useActiveProject()
  const [columnVisibility, setColumnVisibility] = useState({})
  const [rowSelection, setRowSelection] = useState({})
  const [period, setPeriod] = useState<'7d' | '30d'>('7d')

  const {
    pagination,
    setPagination,
    sorting,
    setSorting,
    filters,
    setFilters,
  } = useListQueryState<LinkListFilters>({
    defaults: {
      filters: {},
      pagination: { current: 1, pageSize: 20 },
    },
    readFilters: params => ({
      search: params.get('search') ?? '',
      categoryId: params.get('categoryId') || undefined,
      status: (params.get('status') as LinkListFilters['status']) || undefined,
    }),
    writeFilters: (params, next) => {
      params.set('search', next.search ?? '')
      params.set('categoryId', next.categoryId ?? '')
      params.set('status', next.status ?? '')
    },
  })

  const query = useLinks({
    page: pagination.current,
    limit: pagination.pageSize,
    sort: toSortParam(sorting),
    search: filters.search || undefined,
    projectId,
    categoryId: filters.categoryId,
    status: filters.status,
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

  const handleBulkCheck = async () => {
    await checkEntities(selectedIds)
    setRowSelection({})
  }

  const handleBulkSerpIndex = async () => {
    await serpIndexEntities(selectedIds)
    setRowSelection({})
  }

  const handleBulkExport = async () => {
    try {
      await downloadLinksWorkbook({ ids: selectedIds })
      toast.success(t('page.links.exportDone'))
    }
    catch {
      toast.error(t('toast.error'))
    }
  }

  // Only block UI on first load — background refetch must not flash skeleton
  const showSkeleton = query.isLoading && !query.data

  if (!projectId) {
    return (
      <div className="mt-4">
        <ActiveProjectEmptyState />
      </div>
    )
  }

  return (
    <div className="mt-2 space-y-2">
      <SummaryStrip
        projectId={projectId}
        period={period}
        onPeriodChange={setPeriod}
        status={filters.status}
        onStatusChange={next => setFilters({ status: next })}
        categoryId={filters.categoryId}
        onCategoryChange={next => setFilters({ categoryId: next })}
      />

      <div className="mt-4 flex w-full flex-wrap items-end justify-between gap-2 py-2 max-md:flex-col max-md:items-stretch">
        <DataTableFilters
          projectId={projectId}
          filters={filters}
          setFilters={setFilters}
        />
        <div className="flex items-end gap-2">
          <TableSelectionDropdown
            selectedCount={selectedIds.length}
            onRemove={handleBulkRemove}
            removePermission="link.remove"
            onCheck={handleBulkCheck}
            checkPermission="link.check"
            checkLabel={t('page.links.check')}
            onExport={() => void handleBulkExport()}
            exportPermission="link.get"
            extraActions={[
              {
                label: t('page.links.serpCheck'),
                onClick: handleBulkSerpIndex,
                permission: 'link.check',
                icon: <SearchCheck className="h-4 w-4" />,
              },
            ]}
          />
          <ColumnVisibilityMenu table={table} tableId="links" />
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

      <HistorySheet
        link={historyLink}
        open={isHistoryOpen}
        onOpenChange={(open) => {
          if (!open) closeHistory()
        }}
      />
    </div>
  )
}
