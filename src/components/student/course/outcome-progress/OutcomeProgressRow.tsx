import StatusBadge from '../../../ui/StatusBadge'
import type { OutcomeCheckpoint, StudentOutcome } from '../../../../services/outcomeProgressService'
import OutcomeMiniBar from './OutcomeMiniBar'
import ReviewLessonLink from './ReviewLessonLink'
import { OUTCOME_STATUS_META, formatMasteryPercent, formatThresholdPercent } from './outcome-progress-format'
import { outcomeEnds } from './outcome-progress-groups'

interface OutcomeProgressRowProps {
  outcome: StudentOutcome
  checkpoints: OutcomeCheckpoint[]
  passThreshold: number
  onOpenLesson: (lessonId: string, courseId?: string) => void
}

/** One learning outcome on one line: code, description, a slim bar from entry to now, its level and status. */
export default function OutcomeProgressRow({ outcome, checkpoints, passThreshold, onOpenLesson }: OutcomeProgressRowProps) {
  const status = OUTCOME_STATUS_META[outcome.status] ?? OUTCOME_STATUS_META.NOT_ASSESSED
  const lessons = outcome.status === 'IN_PROGRESS' ? outcome.reviewLessons.slice(0, 3) : []
  const threshold = passThreshold > 0 ? passThreshold : 0.7
  const { entry, entryLabel, current, currentLabel } = outcomeEnds(outcome, checkpoints)
  const moved = entry != null && current != null && Math.abs(current - entry) >= 0.02
  const label = `${entryLabel} ${formatMasteryPercent(entry)}, ${currentLabel} ${formatMasteryPercent(current)}, ngưỡng ${formatThresholdPercent(threshold)}%`

  return (
    <li className="py-2.5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex min-w-0 flex-[1_1_18rem] items-start gap-2">
          <span className="shrink-0 rounded-full bg-primary-soft px-2 py-0.5 text-xs font-bold text-primary-text">{outcome.code}</span>
          <p className="line-clamp-2 min-w-0 text-sm leading-snug font-semibold text-text-heading" title={outcome.description}>{outcome.description}</p>
        </div>
        <div className="flex shrink-0 items-center gap-3 max-sm:w-full">
          <span className="w-36 max-sm:flex-1">
            <OutcomeMiniBar entry={entry} current={current} threshold={threshold} label={label} />
          </span>
          <span className="w-24 text-right text-sm whitespace-nowrap tabular-nums max-sm:w-auto">
            {moved && <span className="text-text-body">{formatMasteryPercent(entry)} → </span>}
            <strong className={current != null && current >= threshold ? 'text-practice' : 'text-text-heading'}>{formatMasteryPercent(current)}</strong>
          </span>
          <StatusBadge tone={status.tone} className="min-w-28 justify-center">{status.label}</StatusBadge>
        </div>
      </div>
      {lessons.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-text-body">Ôn lại</span>
          <ul aria-label={`Ôn lại ${outcome.code}`} className="contents">
            {lessons.map((lesson) => (
              <li key={lesson.lessonId} className="min-w-0 max-w-full">
                <ReviewLessonLink lesson={lesson} onOpenLesson={onOpenLesson} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </li>
  )
}
