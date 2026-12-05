import type { MouseEvent, ReactNode } from 'react'
import { Check, ChevronDown, X } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { cn } from 'cn'

import {
  Badge,
  Button,
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui'

export type SelectMenuOption = {
  value: string
  label: string
  disabled?: boolean
}

export type SelectMenuProps = {
  options: SelectMenuOption[]
  value?: string | string[] | null
  onValueChange?: (value: string | string[]) => void
  placeholder?: string
  disabled?: boolean
  isSearch?: boolean
  isMulti?: boolean
  clearable?: boolean
  className?: string
  triggerClassName?: string
  emptyMessage?: string
  searchPlaceholder?: string
  renderOption?: (option: SelectMenuOption) => ReactNode
  renderValue?: (option: SelectMenuOption) => ReactNode
}

function toIdArray(value: string | string[] | null | undefined): string[] {
  if (Array.isArray(value)) return value.filter(Boolean)
  if (typeof value === 'string' && value) return [value]
  return []
}

export function SelectMenu({
  options,
  value,
  onValueChange,
  placeholder,
  disabled = false,
  isSearch = false,
  isMulti = false,
  clearable = false,
  className,
  triggerClassName,
  emptyMessage,
  searchPlaceholder,
  renderOption,
  renderValue,
}: SelectMenuProps) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)

  const selectedIds = useMemo(() => toIdArray(value), [value])
  const optionsByValue = useMemo(
    () => new Map(options.map(option => [option.value, option])),
    [options],
  )
  const selectedOptions = useMemo(
    () =>
      selectedIds.map(id => optionsByValue.get(id) ?? { value: id, label: id }),
    [optionsByValue, selectedIds],
  )

  const emitChange = useCallback((next: string[]) => {
    if (isMulti) onValueChange?.(next)
    else onValueChange?.(next[0] ?? '')
  }, [isMulti, onValueChange])

  const selectId = useCallback((id: string) => {
    const exists = selectedIds.includes(id)

    if (isMulti) {
      emitChange(exists ? selectedIds.filter(v => v !== id) : [...selectedIds, id])
      return
    }

    if (clearable && exists) {
      emitChange([])
      setOpen(false)
      return
    }

    emitChange([id])
    setOpen(false)
  }, [clearable, emitChange, isMulti, selectedIds])

  const removeId = useCallback((id: string, event: MouseEvent) => {
    event.preventDefault()
    event.stopPropagation()
    if (!isMulti) return
    emitChange(selectedIds.filter(v => v !== id))
  }, [emitChange, isMulti, selectedIds])

  const displayPlaceholder = placeholder ?? t('component.selectMenu.placeholder')

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={open}
            disabled={disabled}
            className={cn(
              'w-full max-w-full min-w-0 justify-between font-normal',
              isMulti && selectedOptions.length > 0 && 'h-auto min-h-9 py-1',
              triggerClassName,
            )}
          >
            <span className="flex min-w-0 flex-1 items-center gap-1 overflow-hidden">
              {selectedOptions.length === 0 ? (
                <span className="truncate text-muted-foreground">{displayPlaceholder}</span>
              ) : isMulti ? (
                <span className="flex flex-wrap gap-1">
                  {selectedOptions.map(option => (
                    <Badge key={option.value} variant="secondary" className="gap-1 pr-1">
                      {renderValue ? renderValue(option) : option.label}
                      <span
                        role="button"
                        tabIndex={-1}
                        className="rounded-sm opacity-60 hover:opacity-100"
                        onClick={event => removeId(option.value, event)}
                        onKeyDown={() => undefined}
                      >
                        <X className="size-3" />
                      </span>
                    </Badge>
                  ))}
                </span>
              ) : (
                <span className="truncate">
                  {renderValue
                    ? renderValue(selectedOptions[0]!)
                    : selectedOptions[0]!.label}
                </span>
              )}
            </span>
            <ChevronDown className="size-4 shrink-0 opacity-50" />
          </Button>
        }
      />

      <PopoverContent
        align="start"
        sideOffset={4}
        className={cn('w-(--anchor-width) min-w-56 p-0', className)}
      >
        <Command>
          {isSearch && (
            <CommandInput
              placeholder={searchPlaceholder ?? t('component.selectMenu.searchPlaceholder')}
            />
          )}
          <CommandList>
            <CommandEmpty>
              {emptyMessage ?? t('component.selectMenu.noResults')}
            </CommandEmpty>
            <CommandGroup>
              {options.map((option) => {
                const isSelected = selectedIds.includes(option.value)
                return (
                  <CommandItem
                    key={option.value}
                    value={option.label}
                    keywords={[option.value]}
                    disabled={option.disabled}
                    onSelect={() => selectId(option.value)}
                  >
                    {renderOption ? renderOption(option) : option.label}
                    <Check
                      className={cn(
                        'ml-auto size-3.5',
                        isSelected ? 'opacity-100' : 'opacity-0',
                      )}
                    />
                  </CommandItem>
                )
              })}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
