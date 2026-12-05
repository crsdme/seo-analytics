import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { Button, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui'
import { useDebounceCallback } from '@/utils/hooks/useDebounceCallback'

export function TablePagination({
  pagination,
  totalPages,
  changePagination,
  selectedCount = 0,
  totalCount,
}: {
  pagination: { current: number, pageSize: number }
  totalPages: number
  changePagination: (value: { current: number, pageSize: number }) => void
  selectedCount?: number
  totalCount: number
}) {
  const { t } = useTranslation()

  const changePaginationCallback = useDebounceCallback((value: { current: number, pageSize: number }) => {
    changePagination(value)
  }, 50)

  const pageSizeItems = [
    { label: '10', value: '10' },
    { label: '20', value: '20' },
    { label: '50', value: '50' },
    { label: '100', value: '100' },
  ]

  return (
    <div className="flex justify-end gap-4 py-2 max-md:flex-col">
      {selectedCount > 0 && (
        <span className="w-full text-sm text-muted-foreground">
          {t('component.pagination.selected', {
            selected: selectedCount,
            total: totalCount,
          })}
        </span>
      )}
      <div className="flex items-center justify-end gap-2 max-md:flex-wrap">
        <span className="mr-2 text-center text-sm text-muted-foreground">
          {t('component.pagination.current', {
            current: pagination.current,
            total: totalPages,
          })}
        </span>
        <Select
          items={pageSizeItems}
          value={String(pagination.pageSize)}
          onValueChange={value =>
            changePaginationCallback({
              current: pagination.current,
              pageSize: Number(value),
            })}
        >
          <SelectTrigger className="w-20">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {pageSizeItems.map(item => (
              <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="flex items-center gap-1">
          <Button
            variant="outline"
            size="icon"
            disabled={pagination.current <= 1}
            onClick={() =>
              changePaginationCallback({
                current: Math.max(pagination.current - 1, 1),
                pageSize: pagination.pageSize,
              })}
          >
            <ChevronLeft />
          </Button>
          {(() => {
            const maxVisiblePages = 5
            const startPage = Math.max(1, pagination.current - Math.floor(maxVisiblePages / 2))
            const endPage = Math.min(totalPages, startPage + maxVisiblePages - 1)

            return Array.from({ length: endPage - startPage + 1 }, (_, i) => {
              const pageNumber = startPage + i
              return (
                <Button
                  key={pageNumber}
                  variant={pagination.current === pageNumber ? 'default' : 'outline'}
                  size="icon"
                  onClick={() =>
                    changePaginationCallback({
                      current: pageNumber,
                      pageSize: pagination.pageSize,
                    })}
                >
                  {pageNumber}
                </Button>
              )
            })
          })()}
          <Button
            variant="outline"
            size="icon"
            disabled={!(pagination.current < totalPages)}
            onClick={() =>
              changePaginationCallback({
                current: Math.min(pagination.current + 1, totalPages),
                pageSize: pagination.pageSize,
              })}
          >
            <ChevronRight />
          </Button>
        </div>
      </div>
    </div>
  )
}
