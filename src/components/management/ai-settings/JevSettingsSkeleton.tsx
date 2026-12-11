import Skeleton from '../../ui/Skeleton'

export default function JevSettingsSkeleton() {
  return (
    <div
      aria-label="Đang tải cấu hình thêm nhãn"
      className="divide-y divide-card-border overflow-hidden rounded-xl border border-card-border"
    >
      <div className="flex items-center gap-6 bg-background-gray-secondary px-4 py-3">
        <Skeleton className="h-3 w-16" />
        <Skeleton className="h-3 w-12" />
        <Skeleton className="h-3 w-16" />
        <Skeleton className="h-3 w-16" />
        <Skeleton className="h-3 w-14" />
      </div>
      <div className="flex items-center gap-6 px-4 py-3.5">
        <Skeleton className="size-9 shrink-0" />
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-4 w-20" />
      </div>
      <div className="grid gap-4 px-5 py-4 sm:grid-cols-2 lg:grid-cols-3">
        <Skeleton className="h-16" />
        <Skeleton className="h-16" />
        <Skeleton className="h-16" />
      </div>
    </div>
  )
}
