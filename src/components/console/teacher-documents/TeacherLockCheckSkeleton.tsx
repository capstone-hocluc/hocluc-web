import { Skeleton } from '../../tailgrids/core/skeleton'

export default function TeacherLockCheckSkeleton() {
  return (
    <div role="status" aria-label="Đang kiểm tra giấy tờ giảng viên" className="space-y-5">
      <div className="rounded-xl border border-card-border bg-card-background p-6" aria-hidden="true">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <Skeleton className="h-7 w-64" />
            <Skeleton className="h-4 w-80 max-w-full" />
          </div>
          <Skeleton className="h-10 w-32 rounded-lg" />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
        {[0, 1, 2].map((card) => (
          <div key={card} className="space-y-3 rounded-xl border border-card-border bg-card-background p-5">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-7 w-20" />
            <Skeleton className="h-3 w-40" />
          </div>
        ))}
      </div>
    </div>
  )
}
