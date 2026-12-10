import Skeleton from '../../ui/Skeleton'

/** Laid out like the KPI page: the number tiles, the quota rows, the make-up rows. */
export default function TeacherKpiSkeleton() {
  return (
    <div aria-label="Đang tải chỉ số dạy" className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-4 rounded-xl border border-card-border px-1 py-4 lg:grid-cols-5">
        {Array.from({ length: 5 }, (_, index) => (
          <div key={index} className="flex flex-col gap-2 px-4">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-7 w-16" />
          </div>
        ))}
      </div>
      {[3, 2].map((rows) => (
        <div key={rows} className="overflow-hidden rounded-xl border border-card-border">
          <div className="border-b border-card-border px-5 py-4">
            <Skeleton className="h-5 w-36" />
          </div>
          {Array.from({ length: rows }, (_, row) => (
            <div key={row} className="flex items-center justify-between gap-4 px-5 py-4">
              <Skeleton className="h-4 w-56" />
              <Skeleton className="h-4 w-32" />
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}
