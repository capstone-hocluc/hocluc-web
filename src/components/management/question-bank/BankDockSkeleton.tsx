import { Skeleton } from '../../tailgrids/core/skeleton'
import { BANK_DOCK_BOX } from './bank-dock-box'

/** Stands where the assistant's chat will be while its code loads. */
export default function BankDockSkeleton() {
  return (
    <div role="status" aria-label="Đang tải trợ lý AI" className={`${BANK_DOCK_BOX} flex-col gap-3 bg-card-background p-4`}>
      <Skeleton className="h-6 w-32" />
      <Skeleton className="mx-auto mt-16 h-7 w-3/4" />
      <Skeleton className="mx-auto h-9 w-2/3 rounded-full" />
      <Skeleton className="mx-auto h-9 w-1/2 rounded-full" />
      <Skeleton className="mt-auto h-24 w-full rounded-2xl" />
    </div>
  )
}
