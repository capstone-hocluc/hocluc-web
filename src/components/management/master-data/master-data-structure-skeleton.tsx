import { cn } from '../../../lib/cn'
import { Skeleton } from '../../tailgrids/core/skeleton'
import { HEAD_COLUMNS, TREE_WIDTHS } from './structure-tree-columns'

/** Mirrors the structure tree: the search, the heads, then domain rows, the first carried on to skills and mistakes. */
export default function MasterDataStructureSkeleton() {
  return (
    <div
      role="status"
      aria-label="Đang tải cấu trúc"
      className={cn(
        'overflow-hidden rounded-xl border border-card-border bg-card-background',
        TREE_WIDTHS
      )}
    >
      <div className="border-b border-card-border px-4 py-3">
        <Skeleton className="h-9 w-full rounded-lg sm:max-w-md" />
      </div>
      <div
        className={cn(
          'grid border-b border-card-border bg-background-gray-secondary px-4 py-3.5',
          HEAD_COLUMNS
        )}
      >
        {[0, 1, 2, 3].map((head) => (
          <Skeleton key={head} className="ml-2.5 h-3 w-20" />
        ))}
      </div>
      {[0, 1, 2, 3].map((row) => (
        <div
          key={row}
          className={cn('grid px-4 py-4', HEAD_COLUMNS, row > 0 && 'border-t border-card-border')}
        >
          <Skeleton className="ml-2.5 h-4 w-28 max-w-[80%]" />
          <div className="flex flex-col gap-5">
            {Array.from({ length: row === 0 ? 3 : 2 }, (_, item) => (
              <Skeleton key={item} className="ml-2.5 h-3.5 w-32 max-w-[80%]" />
            ))}
          </div>
          {row === 0 && (
            <>
              <div className="flex flex-col gap-5">
                {[0, 1, 2].map((item) => (
                  <div key={item} className="ml-2.5 flex flex-col gap-1.5">
                    <Skeleton className="h-3.5 w-36 max-w-[80%]" />
                    <Skeleton className="h-3 w-24" />
                  </div>
                ))}
              </div>
              <div className="flex flex-col gap-5">
                {[0, 1, 2].map((item) => (
                  <Skeleton key={item} className="ml-2.5 h-3.5 w-32 max-w-[80%]" />
                ))}
              </div>
            </>
          )}
        </div>
      ))}
    </div>
  )
}
