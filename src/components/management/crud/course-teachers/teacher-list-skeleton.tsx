import { Skeleton } from '../../../tailgrids/core/skeleton'

export default function TeacherListSkeleton({
  count,
  className,
}: {
  count: number
  className?: string
}) {
  return (
    <div role="status" aria-label="Đang tải giảng viên" className={className}>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} aria-hidden="true" className="flex min-h-16 items-center gap-3 py-2">
          <Skeleton className="size-10 shrink-0 rounded-full" />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-3 w-2/3" />
          </div>
          <Skeleton className="h-8.5 w-12 shrink-0 rounded-lg" />
        </div>
      ))}
    </div>
  )
}
