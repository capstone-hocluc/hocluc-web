import type { ButtonHTMLAttributes } from 'react'
import { cn } from '../../../lib/cn'
import MathText from '../../ui/MathText'
import type { QuestionStatus } from './exam-draft'
import { STATUS_DOT } from './exam-rail-status'

const STATUS_LABEL: Record<QuestionStatus, string> = {
  ok: '',
  'missing-answer': ', thiếu đáp án',
  'needs-review': ', cần rà soát',
}

/** The stem on one line, its formulas set inline (a display formula too, so the line stays one line). */
function preview(text: string) {
  // A stem keeps its bold, italic and underline as tags: the list shows only its words.
  return text.replace(/<\/?(?:b|i|u|sub|sup)>/g, '').replace(/\$\$/g, '$').replace(/\s+/g, ' ').trim()
}

/**
 * One question in the editor's list, drawn as a line of the AI workspace's outline: its number, the start of its
 * stem, and a dot when it still needs an answer or a review. The row the author is on is lit by its text.
 */
export default function ExamRailRow({ number, text, status, selected, className, ...props }: {
  number: number
  text: string
  status: QuestionStatus
  selected: boolean
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  const stem = preview(text)
  return (
    <button
      type="button"
      aria-current={selected ? 'true' : undefined}
      aria-label={`Câu ${number}${STATUS_LABEL[status]}`}
      title={stem.replace(/\$/g, '') || undefined}
      {...props}
      className={cn(
        'flex min-w-0 cursor-pointer items-center gap-2 rounded-full border-0 bg-transparent py-1.5 pr-2.5 pl-7 text-left text-[13px] transition-colors outline-none select-none hover:bg-background-gray-secondary focus-visible:ring-2 focus-visible:ring-input-primary-focus-border disabled:cursor-default',
        selected ? 'font-medium text-primary-text' : 'text-text-secondary',
        className,
      )}
    >
      <span className={cn('shrink-0 tabular-nums', !selected && 'text-text-primary')}>Câu {number}</span>
      <span className="min-w-0 flex-1 truncate [&_.katex]:text-[1em]"><MathText>{stem}</MathText></span>
      {status !== 'ok' && <span aria-hidden className={cn('size-2 shrink-0 rounded-full', STATUS_DOT[status])} />}
    </button>
  )
}
