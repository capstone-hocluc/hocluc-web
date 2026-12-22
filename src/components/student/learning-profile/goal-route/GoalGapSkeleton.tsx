import Skeleton from '../../../ui/Skeleton'

/** Matches the goal-gap card: scale numbers, bar and gap summary. */
export default function GoalGapSkeleton() {
  return (
    <div role="status" aria-label="Đang tải mục tiêu học tập" className="space-y-4 rounded-2xl bg-surface-brand p-4 sm:p-5">
      <div className="flex items-end justify-between gap-4">
        <Skeleton className="h-12 w-32 rounded-xl" />
        <Skeleton className="h-12 w-32 rounded-xl" />
      </div>
      <Skeleton className="h-3.5 w-full rounded-full" />
      <Skeleton className="mx-auto h-8 w-64 rounded-xl" />
    </div>
  )
}
