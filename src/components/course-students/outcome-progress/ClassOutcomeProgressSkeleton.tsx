import { Skeleton } from '../../tailgrids/core/skeleton'

/** Matches the class heatmap: legend row, fixed student column, data columns and average row. */
export default function ClassOutcomeProgressSkeleton() {
  return (
    <div role="status" aria-label="Đang tải tiến bộ lớp" className="space-y-3">
      <div className="flex flex-wrap gap-4">
        {[0, 1, 2, 3].map((item) => <Skeleton key={item} className="h-4 w-28" />)}
      </div>
      <div className="overflow-hidden rounded-xl border border-card-border">
        <div className="flex">
          <div className="w-52 shrink-0 border-r border-card-border">
            <div className="flex h-20 items-center border-b border-card-border bg-background-gray-secondary px-4">
              <Skeleton className="h-5 w-24" />
            </div>
            {[0, 1, 2, 3].map((row) => (
              <div key={row} className="flex h-12 items-center border-b border-card-border px-4">
                <Skeleton className="h-4 w-32" />
              </div>
            ))}
            <div className="flex h-12 items-center border-b border-card-border bg-background-gray-secondary px-4">
              <Skeleton className="h-4 w-28" />
            </div>
          </div>
          <div className="flex min-w-0 flex-1 overflow-hidden">
            {[0, 1, 2].map((col) => (
              <div key={col} className="w-44 shrink-0 border-l border-card-border first:border-l-0">
                <div className="flex h-20 items-center border-b border-card-border bg-background-gray-secondary px-3">
                  <Skeleton className="h-8 w-32" />
                </div>
                {[0, 1, 2, 3].map((row) => (
                  <div key={row} className="flex h-12 items-center border-b border-card-border px-3">
                    <Skeleton className="h-8 w-full rounded-md" />
                  </div>
                ))}
                <div className="flex h-12 items-center border-b border-card-border bg-background-gray-secondary px-3">
                  <Skeleton className="h-8 w-full rounded-md" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
