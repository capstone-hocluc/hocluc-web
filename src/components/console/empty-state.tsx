import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'

export default function EmptyState({ title, description, action, className }: {
  title: string
  description?: string
  action?: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center gap-4 rounded-xl border border-dashed border-card-border px-5 py-10 text-center',
        className,
      )}
    >
      <div role="status" className="space-y-1">
        <p className="text-sm font-medium text-text-primary">{title}</p>
        {description && <p className="text-sm text-text-secondary">{description}</p>}
      </div>
      {action}
    </div>
  )
}
