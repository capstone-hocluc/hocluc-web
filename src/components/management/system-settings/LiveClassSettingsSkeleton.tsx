import Skeleton from '../../ui/Skeleton'
import { liveClassFieldGroups } from './liveClassFields'

export default function LiveClassSettingsSkeleton() {
  return (
    <div aria-label="Đang tải cấu hình" className="flex flex-col gap-6">
      {liveClassFieldGroups.map((group) => (
        <div key={group.title} className="flex flex-col gap-2">
          <Skeleton className="h-4 w-32" />
          <div className="divide-y divide-card-border overflow-hidden rounded-xl border border-card-border">
            <div className="flex gap-6 bg-background-gray-secondary px-4 py-3">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-3 w-28" />
            </div>
            {group.fields.map((field) => (
              <div key={field.key} className="grid grid-cols-[2fr_1fr_1fr] gap-6 px-4 py-3">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-4 w-20" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
