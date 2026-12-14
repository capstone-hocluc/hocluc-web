import type { ComponentProps } from 'react'
import { CircleX, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

export type StepState = 'running' | 'done' | 'failed' | 'cancelled'

/** A single line with an optional hint, such as a question number. */
export function StepRow({
  icon: Icon,
  label,
  detail,
  state,
  className,
  ...props
}: ComponentProps<'div'> & {
  icon: LucideIcon
  label: string
  detail?: string | undefined
  state: StepState
}) {
  const Shown = state === 'failed' ? CircleX : Icon
  const running = state === 'running'
  return (
    <div
      data-slot="run-step"
      data-state={state}
      title={detail ? `${label} · ${detail}` : label}
      className={cn('flex min-w-0 items-center gap-2 py-1 text-sm text-muted-foreground', className)}
      {...props}
    >
      <Shown aria-hidden className={cn('size-4 shrink-0', state === 'failed' && 'text-destructive')} />
      <span className={cn('min-w-0 truncate', running && 'shimmer motion-reduce:animate-none', state === 'cancelled' && 'line-through')}>
        {/* A shimmer paints the whole line: a colour of its own would hide it on the label. */}
        <span className={running ? undefined : 'font-medium text-foreground'}>{label}</span>
        {detail ? ` · ${detail}` : null}
      </span>
    </div>
  )
}
