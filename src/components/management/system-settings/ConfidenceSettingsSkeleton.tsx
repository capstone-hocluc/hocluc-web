import Skeleton from '../../ui/Skeleton'
export default function ConfidenceSettingsSkeleton() {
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
      {Array.from({ length: 3 }, (_, i) => (
        <div key={i} className="grid grid-cols-3 gap-6 px-4 py-3">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-4 w-24" />
        </div>
      ))}
    </div>
  )
}
