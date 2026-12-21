import { Skeleton } from '../../tailgrids/core/skeleton'

export default function TeacherDocumentsSkeleton() {
  return (
    <div role="status" aria-label="Đang tải danh sách giấy tờ" className="space-y-5">
      <div className="grid gap-2.5 sm:grid-cols-2" aria-hidden="true">
        {[0, 1].map((item) => (
          <div
            key={item}
            className="flex items-center justify-between gap-3 rounded-xl border border-card-border px-3.5 py-3"
          >
            <div className="flex-1 space-y-1.5">
              <Skeleton className="h-4 w-36" />
              <Skeleton className="h-3 w-24" />
            </div>
            <Skeleton className="h-6 w-20 rounded-lg" />
          </div>
        ))}
      </div>
      <div className="space-y-3" aria-hidden="true">
        {[0, 1, 2].map((row) => (
          <div
            key={row}
            className="flex items-center justify-between gap-4 rounded-xl border border-card-border px-4 py-3.5"
          >
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-4 w-48" />
              <Skeleton className="h-3 w-64 max-w-full" />
            </div>
            <Skeleton className="h-8 w-20 rounded-lg" />
          </div>
        ))}
      </div>
    </div>
  )
}
