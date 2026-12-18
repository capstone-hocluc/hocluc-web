import * as RadioGroup from '@radix-ui/react-radio-group'
import { useId } from 'react'
import { Repeat2 } from '../../console/icons'
import type { CourseAdmin } from '../../../services/courseAdminService'
import { ACROSS, phaseGroups } from './roadmap-courses'
import RoadmapPhaseChoice from './roadmap-phase-choice'

/**
 * Where a course goes in the roadmap, as a column down its side: the phases in order, numbered and
 * joined like a timeline, then the courses that run across the whole roadmap. The place picked opens to
 * show the courses it already holds. Arrow keys move between the places.
 */
export default function RoadmapPhaseRail({
  course,
  value,
  onChange,
  recent,
}: {
  course: CourseAdmin
  /** A phase id, or {@link ACROSS}. */
  value: string
  onChange: (value: string) => void
  /** The course added last, by its course id. */
  recent: string | null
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
        className="flex flex-col gap-4"
      >
        <ol className="flex flex-col gap-1.5">
          {steps.map((group, index) => (
            <li key={group.key} className="relative">
              {index < steps.length - 1 && (
                <span
                  aria-hidden
                  className="absolute top-9 -bottom-3.5 left-[1.375rem] w-0.5 -translate-x-1/2 rounded-full bg-card-border"
                />
              )}
              <RoadmapPhaseChoice
                group={group}
                marker={index + 1}
                checked={value === group.key}
                recent={recent}
              />
            </li>
          ))}
        </ol>
        {across && (
          <RoadmapPhaseChoice
            group={across}
            marker={<Repeat2 size={14} />}
            checked={value === ACROSS}
            recent={recent}
            dashed
          />
        )}
      </RadioGroup.Root>
    </div>
  )
}
