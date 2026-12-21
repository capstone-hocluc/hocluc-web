import { Skeleton } from '../../tailgrids/core/skeleton'

export default function TeacherStatusTableSkeleton() {
  return (
    <div
      role="status"
      aria-label="Đang tải danh sách giấy tờ giáo viên"
      className="overflow-hidden rounded-xl border border-card-border bg-card-background"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-card-border p-4" aria-hidden="true">
        <Skeleton className="h-10 w-64 rounded-lg" />
        <Skeleton className="h-10 w-40 rounded-lg" />
      </div>
      <div className="divide-y divide-card-border" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((row) => (
          <div key={row} className="flex items-center gap-4 px-4 py-3.5">
            <Skeleton className="size-9 shrink-0 rounded-full" />
            <div className="min-w-0 flex-1 space-y-1.5">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-3 w-48" />
            </div>
            <Skeleton className="h-6 w-20 rounded-lg" />
            <Skeleton className="hidden h-4 w-36 sm:block" />
            <Skeleton className="h-4 w-10" />
          </div>
        ))}
      </div>
    </div>
  )
}
