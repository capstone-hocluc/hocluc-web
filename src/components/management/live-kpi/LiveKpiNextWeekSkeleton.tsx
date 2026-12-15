import Skeleton from '../../ui/Skeleton'
import Card from '../../console/card'
import { FilterToolbar } from '../../console/filter-toolbar'

/** Laid out like `LiveKpiNextWeekList`: its own card, next to the table's. */
export default function LiveKpiNextWeekSkeleton() {
  return (
    <Card as="section" padding="none" role="status" aria-label="Đang tải tuần tới còn thiếu">
      <FilterToolbar>
        <Skeleton className="h-6 w-44" />
      </FilterToolbar>
      <div className="divide-y divide-card-border">
        {Array.from({ length: 3 }, (_, row) => (
          <div key={row} className="flex items-center justify-between gap-3 px-5 py-3.5">
            <Skeleton className="h-5 w-52" />
            <Skeleton className="h-7 w-28" />
          </div>
        ))}
      </div>
    </Card>
  )
}
