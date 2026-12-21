import Skeleton from '../../ui/Skeleton'

export default function AiWorkersStatusSkeleton() {
  return (
    <div
      aria-label="Đang tải trạng thái máy xử lý AI"
      className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl border border-card-border bg-card-background px-4 py-3"
    >
      <Skeleton className="h-7 w-44" />
      <Skeleton className="h-4 w-32" />
      <Skeleton className="h-4 w-32" />
    </div>
  )
}
