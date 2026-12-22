import { AccordionContent, AccordionItem, AccordionTrigger } from '../../../ui/Accordion'
import type { OutcomeCheckpoint } from '../../../../services/outcomeProgressService'
import OutcomeProgressRow from './OutcomeProgressRow'
import { formatMasteryPercent } from './outcome-progress-format'
import type { OutcomeCourseGroupData } from './outcome-progress-groups'

interface OutcomeCourseGroupProps {
  group: OutcomeCourseGroupData
  checkpoints: OutcomeCheckpoint[]
  passThreshold: number
  onOpenLesson: (lessonId: string, courseId?: string) => void
}

/** One child-course group: course title, achieved count, current-average bar and its learning outcome rows. */
export default function OutcomeCourseGroup({ group, checkpoints, passThreshold, onOpenLesson }: OutcomeCourseGroupProps) {
  const threshold = passThreshold > 0 ? passThreshold : 0.7
  const averagePercent = group.currentAverage == null ? 0 : Math.round(group.currentAverage * 100)
  const barTone = group.currentAverage != null && group.currentAverage >= threshold ? 'bg-practice' : 'bg-primary'
  const averageLabel = `Mức hiện tại trung bình ${formatMasteryPercent(group.currentAverage)}`

  return (
    <AccordionItem value={group.courseId} className="overflow-hidden rounded-2xl border border-line-card bg-surface">
      <AccordionTrigger className="gap-3 px-4 py-3.5 hover:bg-surface-brand/50 max-[640px]:px-3">
        <span className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <span className="min-w-0 text-left text-base font-bold text-text-heading">{group.courseTitle}</span>
          <span className="flex shrink-0 items-center gap-3">
            <span className="text-sm font-bold whitespace-nowrap text-text-heading">
              Đạt {group.achievedCount}/{group.totalCount}
            </span>
            <span
              role="img"
              aria-label={averageLabel}
              title={averageLabel}
              className="relative block h-2 w-20 overflow-hidden rounded-full bg-line-soft"
            >
              <span aria-hidden="true" className={`absolute inset-y-0 left-0 rounded-full ${barTone}`} style={{ width: `${averagePercent}%` }} />
            </span>
          </span>
        </span>
      </AccordionTrigger>
      <AccordionContent>
        <ul className="divide-y divide-line border-t border-line px-4 max-[640px]:px-3">
          {group.outcomes.map((outcome) => (
            <OutcomeProgressRow
              key={outcome.outcomeId}
              outcome={outcome}
              checkpoints={checkpoints}
              passThreshold={passThreshold}
              onOpenLesson={onOpenLesson}
            />
          ))}
        </ul>
      </AccordionContent>
    </AccordionItem>
  )
}
