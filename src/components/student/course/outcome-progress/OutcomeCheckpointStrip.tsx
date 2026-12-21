import type { OutcomeCheckpoint } from '../../../../services/outcomeProgressService'
import { formatCheckpointDate } from './outcome-progress-format'

const DOT_CLASS: Record<OutcomeCheckpoint['kind'], string> = {
  ENTRY: 'bg-primary-dark',
  MID: 'bg-assess',
  END: 'bg-practice',
  CURRENT: 'bg-primary',
}

/** The ordered checkpoints of a course: entry, mid-course quizzes/exams and the final/current checkpoint. */
export default function OutcomeCheckpointStrip({ checkpoints }: { checkpoints: OutcomeCheckpoint[] }) {
  if (checkpoints.length === 0) return null
  return (
    <ol aria-label="Các mốc đo tiến bộ" className="flex items-start gap-0 overflow-x-auto pb-1">
      {checkpoints.map((checkpoint, index) => (
        <li key={checkpoint.key} className="flex min-w-0 shrink-0 items-start">
          <div className="flex max-w-40 flex-col items-center gap-1 px-2 text-center">
            <span aria-hidden="true" className={`mt-1 size-2.5 rounded-full ${DOT_CLASS[checkpoint.kind] ?? 'bg-text-muted'}`} />
            <span className="text-xs font-bold break-words text-text-heading">{checkpoint.label}</span>
            {formatCheckpointDate(checkpoint.at) && (
              <span className="text-[11px] font-medium text-text-body">{formatCheckpointDate(checkpoint.at)}</span>
            )}
          </div>
          {index < checkpoints.length - 1 && (
            <span aria-hidden="true" className="mt-[9px] h-px w-6 shrink-0 bg-line-card" />
          )}
        </li>
      ))}
    </ol>
  )
}
