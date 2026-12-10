import type { ReactNode } from 'react'
import {
  Autocomplete,
  Input,
  ListBox,
  Popover,
  SearchField,
  useFilter,
} from 'react-aria-components'
import { Search } from './icons'

/**
 * The menu of a long select: a search box on top filters the options as you type, ignoring accents
 * and case, so "toan" finds "Toán học". It sits in the select's own popover and list, so picking,
 * keyboard moves and the selected mark work as in the plain menu.
 */
export default function SelectSearchContent({
  children,
  portalContainer,
}: {
  children: ReactNode
  portalContainer?: Element
}) {
  const { contains } = useFilter({ sensitivity: 'base' })
  return (
    <Popover
      offset={4}
      data-hocluc-select-menu=""
      UNSTABLE_portalContainer={portalContainer}
      className="z-[100] flex max-h-80 w-(--trigger-width) min-w-56 flex-col overflow-hidden rounded-lg border border-card-border bg-background-white-secondary shadow-lg animation-duration-150 ease-out data-entering:animate-in data-entering:fade-in-0 data-exiting:animate-out data-exiting:fade-out-0"
    >
      <Autocomplete filter={contains}>
        <SearchField
          aria-label="Tìm trong danh sách"
          autoFocus
          className="border-b border-card-border p-1.5"
        >
          <div className="flex h-9 items-center gap-2 rounded-md bg-background-gray-secondary px-2 text-icon-tertiary">
            <Search size={16} aria-hidden="true" />
            <Input
              placeholder="Tìm..."
              className="w-full min-w-0 bg-transparent text-sm text-text-primary outline-none placeholder:text-text-tertiary [&::-webkit-search-cancel-button]:hidden"
            />
          </div>
        </SearchField>
        <ListBox
          className="app-scroll min-h-0 flex-1 overflow-auto p-1 outline-none"
          renderEmptyState={() => (
            <p className="m-0 px-2 py-2 text-sm text-text-tertiary">Không có kết quả.</p>
          )}
        >
          {children}
        </ListBox>
      </Autocomplete>
    </Popover>
  )
}
