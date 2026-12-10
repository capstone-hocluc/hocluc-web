import { cn } from '../../../lib/cn'
import { Check } from '../../console/icons'

export interface CourseFormStep {
  id: string
  label: string
  /** Fields of this step still needed before review. */
  missing: number
  /** Opened at least once; a step never opened is not called complete. */
  seen: boolean
}

// The steps of the course form across the top of the card; any step opens on click.
export default function CourseFormSteps({
  steps,
  current,
  onOpen,
}: {
  steps: CourseFormStep[]
  current: string
  onOpen: (id: string) => void
}) {
  return (
    <ol aria-label="Các bước" className="flex items-center gap-3 flex-wrap px-5 py-4">
      {steps.map((step, position) => {
        const active = step.id === current
        const done = !active && step.seen && step.missing === 0
        return (
          <li
            key={step.id}
            className={cn(
              'flex min-w-0 items-center gap-3',
              position < steps.length - 1 && 'sm:flex-1'
            )}
          >
            <button
              type="button"
              aria-current={active ? 'step' : undefined}
              onClick={() => onOpen(step.id)}
              className="flex shrink-0 cursor-pointer items-center gap-2.5 rounded-lg border-0 bg-transparent p-1 text-left"
            >
              <span
                className={cn(
                  'grid size-8 shrink-0 place-items-center rounded-full text-sm font-semibold',
                  active
                    ? 'bg-primary text-white'
                    : done
                      ? 'bg-badge-success-background text-badge-success-text'
                      : 'border border-card-border bg-background-gray-secondary text-text-secondary'
                )}
              >
                {done ? <Check size={16} aria-hidden="true" /> : position + 1}
              </span>
              <span className="flex flex-col">
                <span
                  className={cn(
                    'text-sm font-medium whitespace-nowrap',
                    active ? 'text-text-primary' : 'text-text-secondary'
                  )}
                >
                  {step.label}
                </span>
                <span className="sr-only">
                  {step.missing > 0 ? `Thiếu ${step.missing}` : step.seen ? 'Đã đủ' : 'Chưa mở'}
                </span>
              </span>
            </button>
            {position < steps.length - 1 && (
              <span
                aria-hidden="true"
                className="hidden h-px min-w-6 flex-1 bg-card-border sm:block"
              />
            )}
          </li>
        )
      })}
    </ol>
  )
}
