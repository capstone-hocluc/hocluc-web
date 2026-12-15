import Skeleton from '../../ui/Skeleton'
import { cn } from '../../../lib/cn'

/** The strip's shape while its classes load: the same cards, blank. */
export default function LiveStripSkeleton({ count = 2, className }: { count?: number; className?: string }) {
  return (
    <div
      role="status"
      aria-label="Đang tải lớp học trực tuyến"
      className={cn('flex gap-4 overflow-hidden', className)}
    >
      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          className="flex w-[290px] shrink-0 flex-col gap-3 rounded-2xl border border-live-line bg-live-tint p-5 sm:w-[320px]"
        >
          <div className="flex gap-4">
            <Skeleton className="size-[68px] shrink-0 rounded-full" />
            <div className="flex flex-1 flex-col gap-2">
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-3 w-2/3" />
            </div>
          </div>
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-9 w-full rounded-full" />
        </div>
      ))}
    </div>
  )
}
