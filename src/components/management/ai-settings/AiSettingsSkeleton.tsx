import Skeleton from '../../ui/Skeleton'
import { providers } from './providers'

export default function AiSettingsSkeleton() {
  return (
    <div
      aria-label="Đang tải cấu hình AI"
      className="divide-y divide-card-border overflow-hidden rounded-xl border border-card-border"
    >
      {providers.map((provider) => (
        <div key={provider.id} className="flex items-center gap-4 px-4 py-3">
          <Skeleton className="size-10 shrink-0" />
          <Skeleton className="h-4 w-48" />
          <Skeleton className="ml-auto h-6 w-11 rounded-full" />
        </div>
      ))}
    </div>
  )
}
