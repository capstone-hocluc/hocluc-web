import Skeleton from '../../ui/Skeleton'
import { providers } from './providers'

export default function AiSettingsSkeleton() {
  return (
    <div
      aria-label="Đang tải cấu hình AI"
      className="divide-y divide-card-border overflow-hidden rounded-xl border border-card-border"
    >
      <div className="flex items-center gap-6 bg-background-gray-secondary px-4 py-3">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-3 w-16" />
        <Skeleton className="h-3 w-16" />
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-3 w-24" />
        <Skeleton className="ml-auto h-3 w-8" />
      </div>
      {providers.map((provider) => (
        <div key={provider.id} className="flex items-center gap-6 px-4 py-3.5">
          <Skeleton className="size-9 shrink-0" />
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-6 w-20" />
          <Skeleton className="h-6 w-20" />
          <Skeleton className="h-4 w-16" />
          <Skeleton className="h-4 w-24" />
          <Skeleton className="ml-auto h-6 w-11 rounded-full" />
        </div>
      ))}
      <div className="px-4 py-3.5">
        <Skeleton className="h-4 w-44" />
      </div>
    </div>
  )
}
