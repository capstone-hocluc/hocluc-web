import Skeleton from '../../../ui/Skeleton'

export default function LiveReplaySkeleton() {
  return (
    <div className="flex flex-col gap-4" role="status" aria-label="Đang tải bản ghi">
      <Skeleton className="h-8 w-2/3 max-w-[520px]" />
      <Skeleton className="h-5 w-72 max-w-full" />
      <Skeleton className="aspect-video w-full rounded-2xl" />
    </div>
  )
}
