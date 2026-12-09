import type { QuizLabelRun } from './use-quiz-label-run'

/** What the skill labelling job is doing, in the editor's status bar. */
export default function QuizLabelStatus({ run }: { run: QuizLabelRun }) {
  if (!run.message && !run.error) return null
  return (
    <span className="flex min-w-0 items-center gap-2 px-2 text-xs">
      {run.message && <span role="status" className="truncate text-text-tertiary">{run.message}</span>}
      {run.error && <span role="alert" className="truncate text-badge-error-text">{run.error}</span>}
    </span>
  )
}
