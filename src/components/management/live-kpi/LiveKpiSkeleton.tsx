import Skeleton from '../../ui/Skeleton'

export default function LiveKpiSkeleton() {
  return (
    <div aria-label="Đang tải KPI" className="flex flex-col gap-5">
      <div className="overflow-hidden rounded-xl border border-card-border">
        <div className="flex gap-6 bg-background-gray-secondary px-4 py-3">
          {['w-1/4', 'w-16', 'w-16', 'w-16', 'w-14', 'w-20', 'w-16', 'w-20'].map((width, index) => (
            <Skeleton key={index} className={`h-3 ${width}`} />
          ))}
        </div>
        {Array.from({ length: 5 }, (_, row) => (
          <div key={row} className="flex items-center gap-6 border-b border-card-border px-4 py-4 last:border-b-0">
            {['w-1/4', 'w-16', 'w-16', 'w-16', 'w-14', 'w-20', 'w-16', 'w-20'].map((width, index) => (
              <Skeleton key={index} className={`h-4 ${width}`} />
            ))}
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-3 rounded-xl border border-card-border p-5">
        <Skeleton className="h-5 w-44" />
        {Array.from({ length: 3 }, (_, row) => (
          <Skeleton key={row} className="h-10 w-full rounded-lg" />
        ))}
      </div>
    </div>
  )
}
