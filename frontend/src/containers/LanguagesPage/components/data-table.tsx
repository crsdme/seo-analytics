import { flexRender } from '@tanstack/react-table'
import { getCoreRowModel, useLegacyTable } from '@tanstack/react-table/legacy'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { useLanguages } from '@/api/hooks/language'
import { ColumnVisibilityMenu, TablePagination } from '@/components'
import {
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui'
import { useListQueryState } from '@/utils/hooks'
import { useColumns } from './columns'
import { DataTableFilters, type LanguageListFilters } from './data-table-filters'

function toSortParam(sorting: Array<{ id: string, desc: boolean }>) {
  if (!sorting.length) return undefined
  return sorting.map(s => `${s.id}:${s.desc ? 'desc' : 'asc'}`).join(',')
}

export function DataTable() {
  const { t } = useTranslation()
  const [columnVisibility, setColumnVisibility] = useState({})

  const {
    pagination,
    setPagination,
    sorting,
    setSorting,
    filters,
    setFilters,
  } = useListQueryState<LanguageListFilters>({
    defaults: {
      filters: { search: '' },
      pagination: { current: 1, pageSize: 20 },
    },
    readFilters: params => ({
      search: params.get('search') ?? '',
    }),
    writeFilters: (params, next) => {
      params.set('search', next.search ?? '')
    },
  })

  const query = useLanguages({
    page: pagination.current,
    limit: pagination.pageSize,
    sort: toSortParam(sorting),
    search: filters.search || undefined,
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
    onSortingChange: setSorting,
    manualSorting: true,
    enableSortingRemoval: true,
    state: {
      sorting,
      columnVisibility,
      pagination: {
        pageIndex: pagination.current - 1,
        pageSize: pagination.pageSize,
      },
    },
  })

  const showSkeleton = query.isLoading || query.isFetching

  return (
    <div className="mt-6 space-y-2">
      <div className="flex w-full flex-wrap items-start justify-between gap-2 py-2 max-md:flex-col">
        <DataTableFilters filters={filters} setFilters={setFilters} />
        <ColumnVisibilityMenu table={table} tableId="languages" />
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
                    <TableRow key={row.id}>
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
        totalCount={total}
      />
    </div>
  )
}
