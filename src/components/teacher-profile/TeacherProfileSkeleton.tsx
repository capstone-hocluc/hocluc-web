import { Skeleton } from '../tailgrids/core/skeleton'

export default function TeacherProfileSkeleton({ compact = false }: { compact?: boolean }) {
  return (
    <div
      role="status"
      aria-label="Đang tải hồ sơ giảng viên"
      className={compact ? 'space-y-5' : 'space-y-6'}
    >
      <div
        className={
          compact
            ? 'flex items-center gap-4 border-b border-card-border pb-4'
            : 'flex flex-col gap-6 rounded-2xl border border-card-border bg-card-background p-6 sm:flex-row sm:items-center sm:p-8'
        }
        aria-hidden="true"
      >
        <Skeleton className={compact ? 'size-18 shrink-0 rounded-2xl' : 'size-28 shrink-0 rounded-2xl sm:size-32'} />
        <div className="min-w-0 flex-1 space-y-2.5">
          <Skeleton className="h-7 w-52 max-w-full" />
          <Skeleton className="h-4 w-36" />
          <div className="flex gap-2">
            <Skeleton className="h-6 w-20 rounded-full" />
            <Skeleton className="h-6 w-24 rounded-full" />
          </div>
        </div>
      </div>

      <div
        className={compact ? 'space-y-3' : 'space-y-3 rounded-2xl border border-card-border bg-card-background p-6'}
        aria-hidden="true"
      >
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
      </div>

      <div
        className={compact ? 'space-y-3' : 'space-y-3 rounded-2xl border border-card-border bg-card-background p-6'}
        aria-hidden="true"
      >
        <Skeleton className="h-5 w-48" />
        {[0, 1].map((item) => (
          <Skeleton key={item} className="h-18 w-full rounded-xl" />
        ))}
      </div>
    </div>
  )
}
