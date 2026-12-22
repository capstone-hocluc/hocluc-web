import Skeleton from '../../../ui/Skeleton'

export default function PlacementPlanSkeleton() {
  return (
    <div className="space-y-4" role="status" aria-label="Đang tải lộ trình từ bài kiểm tra đầu vào">
      <div className="grid gap-5 rounded-3xl bg-surface-brand p-4 sm:p-5 min-[1400px]:grid-cols-[auto_minmax(0,1fr)] min-[1400px]:items-center">
        <div className="flex items-center gap-4">
          <Skeleton className="size-28 shrink-0 rounded-full" />
          <div className="space-y-2"><Skeleton className="h-4 w-32" /><Skeleton className="h-3 w-48" /><Skeleton className="h-8 w-44 rounded-full" /></div>
        </div>
        <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4].map((subject) => <div key={subject} className="flex items-center gap-3">
            <Skeleton className="size-9 shrink-0 rounded-xl" />
            <div className="flex-1 space-y-1.5"><Skeleton className="h-4" /><Skeleton className="h-2 rounded-full" /></div>
          </div>)}
        </div>
      </div>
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
