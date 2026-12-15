import Skeleton from '../../ui/Skeleton'

const WIDTHS = ['w-1/4', 'w-24', 'w-1/4', 'w-20', 'w-16', 'w-24', 'w-32']

export default function LiveQuotaSkeleton() {
  return (
    <div aria-label="Đang tải chỉ tiêu" role="status" className="flex flex-col">
      <div className="flex items-center gap-6 bg-background-gray-secondary px-4 py-3">
        {WIDTHS.map((width, index) => (
          <Skeleton key={index} className={`h-3 ${width}`} />
        ))}
      </div>
      {Array.from({ length: 4 }, (_, row) => (
        <div key={row} className="flex items-center gap-6 border-b border-card-border px-4 py-4 last:border-b-0">
          {WIDTHS.map((width, index) => (
            <Skeleton key={index} className={`h-4 ${width}`} />
          ))}
        </div>
      ))}
    </div>
  )
}
