import Skeleton from '../../ui/Skeleton'
export default function SePaySettingsSkeleton() {
  return (
    <div
      aria-label="Đang tải cấu hình"
      className="divide-y divide-card-border overflow-hidden rounded-xl border border-card-border"
    >
      <div className="flex gap-6 bg-background-gray-secondary px-4 py-3">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-3 w-28" />
      </div>
      <div className="flex gap-6 px-4 py-3">
        <Skeleton className="h-9 w-40" />
        <Skeleton className="h-9 w-32" />
        <Skeleton className="h-9 w-24" />
      </div>
      <div className="grid gap-4 px-5 py-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-16" />
        ))}
      </div>
    </div>
  )
}
