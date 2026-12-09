import Card from '../../console/card'
import { Skeleton } from '../../tailgrids/core/skeleton'

/** Loading placeholder in the shape of the loaded page: four figures, the chart, two tables. */
export default function RevenueSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-label="Đang tải" role="status">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((cell) => (
          <Card key={cell} className="flex flex-col gap-3">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-8 w-36" />
            <Skeleton className="h-3 w-24" />
          </Card>
        ))}
      </div>
      <Card className="flex flex-col gap-5">
        <div className="flex gap-5">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-4 w-24" />
        </div>
        <Skeleton className="h-64 w-full rounded-lg" />
        <div className="flex justify-between">
          {[0, 1, 2, 3, 4, 5].map((cell) => (
            <Skeleton key={cell} className="h-3 w-10" />
          ))}
        </div>
      </Card>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        {[0, 1].map((table) => (
          <div key={table} className="flex flex-col gap-3">
            <Skeleton className="h-6 w-40" />
            <Card className="flex flex-col gap-4">
              {[0, 1, 2, 3, 4].map((row) => (
                <Skeleton key={row} className="h-5 w-full" />
              ))}
            </Card>
          </div>
        ))}
      </div>
    </div>
  )
}