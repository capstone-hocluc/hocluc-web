import Skeleton from '../../../ui/Skeleton'

/** Matches the outcome lines: code and description on the left, bar, level and status on the right. */
export default function OutcomeProgressSkeleton() {
  return (
    <div role="status" aria-label="Đang tải tiến bộ theo chuẩn đầu ra" className="divide-y divide-line">
      {[0, 1, 2, 3].map((item) => (
        <div key={item} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-2.5">
          <div className="flex min-w-0 flex-[1_1_18rem] items-center gap-2">
            <Skeleton className="h-5 w-12 shrink-0 rounded-full" />
            <Skeleton className="h-4 w-80 max-w-full" />
          </div>
          <div className="flex shrink-0 items-center gap-3 max-sm:w-full">
            <Skeleton className="h-2 w-36 rounded-full max-sm:flex-1" />
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-6 w-28 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  )
}
