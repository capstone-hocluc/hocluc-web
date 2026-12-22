import agenda from '../../student/schedule/StudentAgendaCard.module.css'
import next from '../../student/schedule/StudentNextClassCard.module.css'
import Skeleton from '../../ui/Skeleton'

export type LiveScheduleSkeletonVariant =
  | 'management'
  | 'teacher'
  | 'student'
  | 'wizard-sidebar'

export default function LiveScheduleSkeleton({ variant }: { variant: LiveScheduleSkeletonVariant }) {
  if (variant === 'wizard-sidebar') {
    return (
      <div className="space-y-3 rounded-xl border border-card-border bg-card-background p-4" role="status" aria-label="Đang tải giờ rảnh">
        <Skeleton className="h-5 w-40" />
        {Array.from({ length: 7 }, (_, i) => (
          <div key={i} className="flex items-center gap-2">
            <Skeleton className="h-3.5 w-7" />
            <Skeleton className="h-3.5 flex-1" />
          </div>
        ))}
        <Skeleton className="h-16 w-full" />
      </div>
    )
  }

  if (variant === 'teacher') {
    return (
      <div className="space-y-5" role="status" aria-label="Đang tải lịch dạy">
        <Skeleton className="h-36 w-full rounded-xl" />
        <div className="flex flex-wrap gap-5">
          <Skeleton className="h-96 min-w-0 flex-1 rounded-xl" />
          <Skeleton className="h-72 w-full rounded-xl lg:w-80" />
        </div>
      </div>
    )
  }

  if (variant === 'student') {
    return (
      <div className="space-y-5" role="status" aria-label="Đang tải lịch học">
        <div className={next.card}>
          <div className={next.cover}><Skeleton className="aspect-video w-full" /></div>
          <Skeleton className="h-28 flex-1" />
          <Skeleton className={`${next.action} h-10 w-32 rounded-full`} />
        </div>
        <div className="space-y-5 rounded-2xl border border-line-card p-4 sm:p-5">
          <div className="flex flex-wrap justify-between gap-3">
            <Skeleton className="h-10 w-48" />
            <Skeleton className="h-10 w-full sm:w-72" />
            <Skeleton className="h-10 w-52" />
          </div>
          <div className={agenda.grid}>
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="space-y-3">
                <Skeleton className="aspect-video w-full" />
                <div className="flex gap-3">
                  <Skeleton className="size-10 rounded-full" />
                  <Skeleton className="h-16 flex-1" />
                </div>
                <Skeleton className="h-9 w-32 rounded-full" />
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div role="status" aria-label="Đang tải lịch dạy">
      <Skeleton className="h-[520px] w-full rounded-xl" />
    </div>
  )
}
