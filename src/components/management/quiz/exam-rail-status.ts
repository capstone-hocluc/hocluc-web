import type { QuestionStatus } from './exam-draft'

/** The dot at the end of a question's row for what it still needs; a finished question has none. */
export const STATUS_DOT: Record<Exclude<QuestionStatus, 'ok'>, string> = {
  'missing-answer': 'bg-warning-500',
  'needs-review': 'bg-brand-500',
}
