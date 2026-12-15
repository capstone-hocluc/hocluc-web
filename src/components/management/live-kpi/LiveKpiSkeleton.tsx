import Skeleton from '../../ui/Skeleton'

const COLUMN_WIDTHS = ['w-1/4', 'w-16', 'w-16', 'w-16', 'w-14', 'w-20', 'w-16', 'w-20']

/** Laid out like the loaded table, inside the same card: no border of its own. */
export default function LiveKpiSkeleton() {
  return (
    <div aria-label="Đang tải KPI" role="status">
      <div className="flex gap-6 bg-background-gray-secondary px-4 py-3">
        {COLUMN_WIDTHS.map((width, index) => (
          <Skeleton key={index} className={`h-3 ${width}`} />
        ))}
      </div>
      {Array.from({ length: 5 }, (_, row) => (
        <div key={row} className="flex items-center gap-6 border-b border-card-border px-4 py-4 last:border-b-0">
          {COLUMN_WIDTHS.map((width, index) => (
            <Skeleton key={index} className={`h-4 ${width}`} />
          ))}
        </div>
      ))}
    </div>
  )
}
