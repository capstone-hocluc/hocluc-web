import Skeleton from '../../ui/Skeleton'
import { liveClassFieldGroups } from './liveClassFields'

export default function LiveClassSettingsSkeleton() {
  const first = liveClassFieldGroups[0]
  return (
    <div aria-label="Đang tải cấu hình" className="flex flex-col gap-4">
      <div className="flex gap-2 border-b border-card-border pb-2">
        {liveClassFieldGroups.map((group) => (
          <Skeleton key={group.title} className="h-8 w-28" />
        ))}
      </div>
      <div className="divide-y divide-card-border overflow-hidden rounded-xl border border-card-border">
        <div className="flex gap-6 bg-background-gray-secondary px-4 py-3">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-3 w-16" />
          <Skeleton className="h-3 w-28" />
        </div>
        {first.fields.map((field) => (
          <div key={field.key} className="grid grid-cols-[2fr_1fr_1fr] gap-6 px-4 py-3">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-4 w-20" />
          </div>
        ))}
      </div>
    </div>
  )
}
