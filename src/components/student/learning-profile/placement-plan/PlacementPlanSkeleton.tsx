import Skeleton from '../../../ui/Skeleton'

export default function PlacementPlanSkeleton() {
  return (
    <div className="space-y-4" role="status" aria-label="Đang tải lộ trình từ bài kiểm tra đầu vào">
      <Skeleton className="h-16 rounded-2xl" />
      <div className="grid gap-5 rounded-3xl p-4 lg:grid-cols-[auto_minmax(0,1fr)] lg:items-center">
        <div className="flex items-center gap-4"><Skeleton className="size-24 rounded-full" /><Skeleton className="size-28 rounded-full" /></div>
        <div className="grid gap-3 sm:grid-cols-2">{[0, 1, 2, 3].map((row) => <Skeleton key={row} className="h-12 rounded-xl" />)}</div>
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-3">{[0, 1, 2].map((row) => <div key={row} className="flex gap-3"><Skeleton className="size-9 rounded-full" /><Skeleton className="h-24 flex-1 rounded-2xl" /></div>)}</div>
        <Skeleton className="h-96 rounded-3xl" />
      </div>
    </div>
  )
}
