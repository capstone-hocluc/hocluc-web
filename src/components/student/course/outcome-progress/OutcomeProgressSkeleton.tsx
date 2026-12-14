import Skeleton from '../../../ui/Skeleton'

/** Matches the grouped outcome-progress content: checkpoint strip and child-course group headers. */
export default function OutcomeProgressSkeleton() {
  return (
    <div role="status" aria-label="Đang tải tiến bộ theo chuẩn đầu ra" className="space-y-4">
      <div className="flex gap-3 overflow-hidden">
        {[0, 1, 2, 3].map((item) => <Skeleton key={item} className="h-12 w-28 shrink-0 rounded-xl" />)}
      </div>
      {[0, 1, 2, 3].map((item) => (
        <div key={item} className="flex items-center justify-between gap-3 rounded-2xl border border-line-card p-4">
          <div className="flex min-w-0 items-center gap-3">
            <Skeleton className="size-5 shrink-0 rounded-full" />
            <Skeleton className="h-5 w-64 max-w-full" />
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <Skeleton className="h-4 w-16 rounded-full" />
            <Skeleton className="h-2 w-20 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  )
}
