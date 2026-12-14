import Skeleton from '../../ui/Skeleton'

/** Matches the suggested-course card grid while the API loads. */
export default function SuggestedCoursesSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div role="status" aria-label="Đang tải khóa học đề xuất">
      <span className="sr-only">Đang tải khóa học đề xuất</span>
      <div className="grid gap-4 md:grid-cols-3" aria-hidden="true">
        {Array.from({ length: count }, (_, item) => (
          <div key={item} className="flex flex-col gap-3 overflow-hidden rounded-2xl border border-line-card p-3">
            <Skeleton className="aspect-video w-full rounded-xl" />
            <Skeleton className="h-5 w-3/4 rounded-lg" />
            <Skeleton className="h-4 w-full rounded-lg" />
            <Skeleton className="h-4 w-5/6 rounded-lg" />
            <Skeleton className="mt-2 h-4 w-24 rounded-lg" />
          </div>
        ))}
      </div>
    </div>
  )
}
