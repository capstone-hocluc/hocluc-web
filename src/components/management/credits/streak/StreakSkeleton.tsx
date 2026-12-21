import Skeleton from '../../../ui/Skeleton'

/** The streak tab while it loads: four tiles, the two figure cards, then the rules form. */
export default function StreakSkeleton() {
  return (
    <div aria-label="Đang tải chuỗi học" role="status" className="flex flex-col gap-4">
      <div className="grid grid-cols-4 gap-3 max-lg:grid-cols-2 max-sm:grid-cols-1">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="flex items-center gap-3 rounded-2xl border border-card-border p-4">
            <Skeleton className="size-9 rounded-xl" />
            <div className="flex flex-col gap-2">
              <Skeleton className="h-7 w-14" />
              <Skeleton className="h-3 w-24" />
            </div>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-[3fr_2fr] gap-4 max-lg:grid-cols-1">
        {[4, 3].map((rows, card) => (
          <div key={card} className="flex flex-col gap-4 rounded-2xl border border-card-border p-5">
            <Skeleton className="h-4 w-40" />
            {Array.from({ length: rows }, (_, i) => (
              <Skeleton key={i} className="h-4 w-full" />
            ))}
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-4 rounded-2xl border border-card-border p-5">
        <Skeleton className="h-4 w-32" />
        <div className="grid grid-cols-3 gap-4 max-lg:grid-cols-2 max-sm:grid-cols-1">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="flex flex-col gap-2">
              <Skeleton className="h-3 w-36" />
              <Skeleton className="h-10 w-full" />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
