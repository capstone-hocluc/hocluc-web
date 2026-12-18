import * as RadioGroup from '@radix-ui/react-radio-group'
import type { ReactNode } from 'react'
import { cn } from '../../../lib/cn'
import { sectionSubject, type PhaseGroup } from './roadmap-courses'

/**
 * One place on the roadmap a course can go: its marker, name and how many courses it holds. When it is
 * the place picked, it opens to list those courses, the one just added marked.
 */
export default function RoadmapPhaseChoice({
  group,
  marker,
  checked,
  recent,
  dashed = false,
}: {
  group: PhaseGroup
  marker: ReactNode
  checked: boolean
  /** The course added last, by its course id. */
  recent: string | null
  /** For the courses that run across the whole roadmap rather than in one phase. */
  dashed?: boolean
}) {
  return (
    <div
      className={cn(
        'rounded-lg p-2 transition-colors',
        dashed && 'border border-dashed border-card-border',
        checked
          ? 'border-transparent bg-card-background shadow-xs ring-1 ring-brand-500'
          : 'hover:bg-card-background/70'
      )}
    >
      <RadioGroup.Item
        value={group.key}
        className="group flex w-full cursor-pointer items-start gap-2.5 rounded-md text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
      >
        <span
          aria-hidden
          className="relative flex size-7 shrink-0 items-center justify-center rounded-full border border-text-tertiary/50 bg-card-background text-xs font-semibold text-text-secondary group-data-[state=checked]:border-brand-500 group-data-[state=checked]:bg-brand-500 group-data-[state=checked]:text-white"
        >
          {marker}
        </span>
        <span className="flex min-w-0 flex-col pt-0.5">
          <span className="text-sm font-medium text-text-primary">{group.name}</span>
          <span className="text-xs text-text-tertiary">{group.sections.length} khóa</span>
        </span>
      </RadioGroup.Item>
      {checked && group.sections.length > 0 && (
        <ul className="mt-2 ml-[2.375rem] flex flex-col gap-0.5">
          {group.sections.map((section) => (
            <li
              key={section.id}
              className={cn(
                'flex items-start gap-2 rounded-md px-1.5 py-1 text-xs text-text-secondary',
                section.sectionCourseId === recent && 'bg-brand-500/10 font-medium text-text-primary'
              )}
            >
              <span
                aria-hidden
                className="mt-1 size-2 shrink-0 rounded-full"
                style={{ background: sectionSubject(section).tone }}
              />
              <span className="line-clamp-2">{section.title}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
