import Skeleton from '../../../ui/Skeleton'

export default function PlacementPlanSkeleton() {
  return (
    <div className="space-y-4" role="status" aria-label="Đang tải lộ trình từ bài kiểm tra đầu vào">
      <Skeleton className="h-20 rounded-2xl" />
      <div className="grid gap-3 xl:grid-cols-4">
        {[0, 1, 2, 3].map((stop) => <div key={stop} className="flex gap-3 xl:flex-col xl:gap-2">
          <Skeleton className="size-6 shrink-0 rounded-full xl:self-center" />
          <Skeleton className="h-32 flex-1 rounded-2xl xl:h-72 xl:flex-none" />
        </div>)}
      </div>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(17rem,1fr))] gap-4">{[0, 1, 2].map((card) => <Skeleton key={card} className="h-96 rounded-3xl" />)}</div>
    </div>
  )
}
