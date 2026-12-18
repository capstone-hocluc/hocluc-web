import * as RadioGroup from '@radix-ui/react-radio-group'
import { useId } from 'react'
import { cn } from '../../../lib/cn'
import type { CourseAdmin } from '../../../services/courseAdminService'
import { ACROSS, phaseGroups } from './roadmap-courses'

/**
 * Where a course goes in the roadmap: its phases as numbered steps joined in order, and under them one
 * bar as wide as all of them for the courses that run across the whole roadmap. Each choice shows how
 * many courses it already holds. Arrow keys move between the choices.
 */
export default function RoadmapPhaseSteps({
  course,
  value,
  onChange,
}: {
  course: CourseAdmin
  /** A phase id, or {@link ACROSS}. */
  value: string
  onChange: (value: string) => void
}) {
  const groups = phaseGroups(course)
  const steps = groups.filter((group) => group.phaseId)
  const across = groups.find((group) => !group.phaseId)
  const labelId = useId()
  return (
    <div className="flex flex-col gap-2">
      <span id={labelId} className="text-sm font-medium text-text-primary">
        Thêm vào
      </span>
      <RadioGroup.Root
        aria-labelledby={labelId}
        value={value}
        onValueChange={onChange}
        className="flex flex-col gap-2"
      >
        <ol className="flex flex-col gap-2 sm:flex-row sm:gap-0">
          {steps.map((group, index) => {
            const last = index === steps.length - 1
            return (
              <li key={group.key} className="sm:min-w-0 sm:flex-1">
                <RadioGroup.Item
                  value={group.key}
                  className="group flex w-full cursor-pointer items-center gap-3 text-left focus-visible:outline-none sm:flex-col sm:items-stretch sm:gap-2"
                >
                  <span aria-hidden className="flex items-center">
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-text-tertiary/50 text-xs font-semibold text-text-secondary group-data-[state=checked]:border-brand-500 group-data-[state=checked]:bg-brand-500 group-data-[state=checked]:text-white">
                      {index + 1}
                    </span>
                    {!last && (
                      <span className="mx-2 hidden h-0.5 flex-1 rounded-full bg-text-tertiary/30 sm:block" />
                    )}
                  </span>
                  <span
                    className={cn(
                      'flex min-w-0 flex-1 flex-col rounded-lg bg-background-gray-secondary/60 px-3 py-2 transition-colors group-hover:bg-background-gray-secondary group-focus-visible:outline-2 group-focus-visible:outline-brand-500 group-data-[state=checked]:bg-brand-500/10 group-data-[state=checked]:ring-1 group-data-[state=checked]:ring-brand-500',
                      !last && 'sm:mr-3'
                    )}
                  >
                    <span className="truncate text-sm font-medium text-text-primary">
                      {group.name}
                    </span>
                    <span className="text-xs text-text-tertiary">{group.sections.length} khóa</span>
                  </span>
                </RadioGroup.Item>
              </li>
            )
          })}
        </ol>
        {across && (
          <RadioGroup.Item
            value={ACROSS}
            className="flex w-full cursor-pointer items-baseline justify-between gap-3 rounded-lg border border-dashed border-card-border px-3 py-2 text-left transition-colors hover:bg-background-gray-secondary/60 focus-visible:outline-2 focus-visible:outline-brand-500 data-[state=checked]:border-solid data-[state=checked]:border-brand-500 data-[state=checked]:bg-brand-500/10"
          >
            <span className="text-sm font-medium text-text-primary">{across.name}</span>
            <span className="text-xs text-text-tertiary">{across.sections.length} khóa</span>
          </RadioGroup.Item>
        )}
      </RadioGroup.Root>
    </div>
  )
}
