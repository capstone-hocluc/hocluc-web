import Skeleton from '../../ui/Skeleton'

/** Laid out like `LiveKpiNextWeekList`: its own card, next to the table's. */
export default function LiveKpiNextWeekSkeleton() {
  return (
    <section aria-label="Đang tải tuần tới còn thiếu" className="overflow-hidden rounded-xl border border-card-border bg-card-background">
      <div className="border-b border-card-border px-5 py-4">
        <Skeleton className="h-5 w-44" />
      </div>
      <div className="flex flex-col gap-3 px-5 py-4">
        {Array.from({ length: 3 }, (_, row) => (
          <Skeleton key={row} className="h-5 w-full rounded-lg" />
        ))}
      </div>
    </section>
  )
}
