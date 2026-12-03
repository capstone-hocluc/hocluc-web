import { CheckCircle2, XCircle } from '../console/icons'
import type { QuizReviewOption } from '../../services/assessmentService'
import { cn } from '../../lib/cn'
import MathText from '../ui/MathText'

interface ReviewOptionRowProps {
  option: QuizReviewOption
  index: number
  picked: boolean
}

// One option of a graded question: right options in green, a wrong pick in red, and the student's
// own picks labelled, so a right option missed on a multiple-answer question stands out.
function ReviewOptionRow({ option, index, picked }: ReviewOptionRowProps) {
  const isWrongPick = picked && !option.correct
  return (
    <div
      className={cn(
        'flex min-h-12 items-center gap-3 rounded-xl border px-4 py-2.5 text-[15px]',
        option.correct
          ? 'border-success bg-badge-success-bg font-semibold text-badge-success-text'
          : isWrongPick
            ? 'border-danger-line bg-badge-danger-bg font-semibold text-badge-danger-text'
            : 'border-line bg-surface font-semibold text-text-body'
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'grid size-8 shrink-0 place-items-center rounded-lg text-sm font-bold',
          option.correct
            ? 'bg-success text-white'
            : isWrongPick
              ? 'bg-danger text-white'
              : 'bg-surface-sky text-text-body'
        )}
      >
        {String.fromCharCode(65 + index)}
      </span>
      <span className="min-w-0 flex-1"><MathText>{option.optionText}</MathText></span>
      {picked && <span className="shrink-0 text-xs font-bold">Bạn chọn</span>}
      {option.correct && <CheckCircle2 size={18} className="shrink-0" />}
      {isWrongPick && <XCircle size={18} className="shrink-0" />}
    </div>
  )
}

export default ReviewOptionRow
