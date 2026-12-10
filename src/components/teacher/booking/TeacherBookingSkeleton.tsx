import Skeleton from '../../ui/Skeleton'

/** Laid out like the booking page: the quota rows, then the week grid. */
export default function TeacherBookingSkeleton() {
  return (
    <div aria-label="Đang tải đăng ký dạy" className="flex flex-col gap-5">
      <div className="overflow-hidden rounded-xl border border-card-border">
        <div className="border-b border-card-border px-5 py-4">
          <Skeleton className="h-5 w-40" />
        </div>
        {Array.from({ length: 2 }, (_, row) => (
          <div key={row} className="flex items-center justify-between gap-4 px-5 py-4">
            <div className="flex flex-col gap-2">
              <Skeleton className="h-4 w-48" />
              <Skeleton className="h-3 w-32" />
            </div>
            <div className="flex gap-6">
              {Array.from({ length: 4 }, (_, cell) => (
                <Skeleton key={cell} className="h-4 w-16" />
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="rounded-xl border border-card-border p-4">
        <Skeleton className="h-8 w-full" />
        <Skeleton className="mt-3 h-80 w-full rounded-lg" />
      </div>
    </div>
  )
}
