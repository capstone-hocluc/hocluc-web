import { Skeleton } from '../../tailgrids/core/skeleton'

export default function CourseContentPreviewSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-hidden="true">
      <Skeleton className="h-5 w-64 max-w-full" />
      <div className="flex flex-wrap gap-2 border-b border-card-border pb-2">
        <Skeleton className="h-8 w-36 rounded-lg" />
        <Skeleton className="h-8 w-32 rounded-lg" />
      </div>
      <div className="divide-y divide-card-border">
        {[0, 1, 2].map((row) => (
          <div key={row} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
            <Skeleton className="size-8 shrink-0 rounded-lg" />
            <div className="flex flex-1 flex-col gap-1.5">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-3 w-14" />
            </div>
            <Skeleton className="size-8 shrink-0 rounded-lg" />
            <Skeleton className="size-8 shrink-0 rounded-lg" />
          </div>
        ))}
      </div>
    </div>
  )
}
