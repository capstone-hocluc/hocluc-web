import Skeleton from '../../ui/Skeleton'
import { composeFields } from './composeFields'

export default function ComposeSettingsSkeleton() {
  return (
    <div
      aria-label="Đang tải thông số soạn đề"
      className="divide-y divide-card-border overflow-hidden rounded-xl border border-card-border"
    >
      <div className="flex items-center gap-6 bg-background-gray-secondary px-4 py-3">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-3 w-16" />
        <Skeleton className="h-3 w-28" />
      </div>
      {composeFields.map((field) => (
        <div key={field.key} className="grid grid-cols-3 items-center gap-6 px-4 py-3">
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-4 w-24" />
        </div>
      ))}
    </div>
  )
}
