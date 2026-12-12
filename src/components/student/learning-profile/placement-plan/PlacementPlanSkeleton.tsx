import Skeleton from '../../../ui/Skeleton'

export default function PlacementPlanSkeleton() {
  return (
    <div className="space-y-4" role="status" aria-label="Đang tải lộ trình từ bài kiểm tra đầu vào">
      <Skeleton className="h-16 rounded-2xl" />
      <div className="flex flex-wrap gap-2">{[0, 1, 2, 3].map((chip) => <Skeleton key={chip} className="h-8 w-36 rounded-full" />)}</div>
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-2.5">{[0, 1, 2].map((row) => <Skeleton key={row} className="h-20 rounded-2xl" />)}</div>
        <Skeleton className="h-56 rounded-2xl" />
      </div>
    </div>
  )
}
