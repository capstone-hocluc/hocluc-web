import StatusBadge from '../../../ui/StatusBadge'
import type { OutcomeCheckpoint, StudentOutcome } from '../../../../services/outcomeProgressService'
import OutcomeDumbbell from './OutcomeDumbbell'
import ReviewLessonLink from './ReviewLessonLink'
import { OUTCOME_STATUS_META } from './outcome-progress-format'

interface OutcomeProgressRowProps {
  outcome: StudentOutcome
  checkpoints: OutcomeCheckpoint[]
  passThreshold: number
  onOpenLesson: (lessonId: string, courseId?: string) => void
}

/** One CLO row: code, description, status, dumbbell and up to three review lessons. */
export default function OutcomeProgressRow({ outcome, checkpoints, passThreshold, onOpenLesson }: OutcomeProgressRowProps) {
  const status = OUTCOME_STATUS_META[outcome.status] ?? OUTCOME_STATUS_META.NOT_ASSESSED
  const lessons = outcome.status === 'ACHIEVED' ? [] : outcome.reviewLessons.slice(0, 3)

  return (
    <li className="rounded-2xl border border-line-card bg-surface p-4 max-[640px]:p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-2">
          <span className="shrink-0 rounded-full bg-primary-soft px-2.5 py-1 text-xs font-bold text-primary-text">{outcome.code}</span>
          <p className="min-w-0 text-base leading-snug font-bold text-text-heading">{outcome.description}</p>
        </div>
        <StatusBadge tone={status.tone} className="shrink-0">{status.label}</StatusBadge>
      </div>
      <div className="mt-3">
        <OutcomeDumbbell outcome={outcome} checkpoints={checkpoints} passThreshold={passThreshold} />
      </div>
      {lessons.length > 0 && (
        <div className="mt-3 border-t border-line pt-3">
          <p className="text-sm font-semibold text-text-body">Ôn lại</p>
          <ul className="mt-1.5 flex flex-wrap gap-2">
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
