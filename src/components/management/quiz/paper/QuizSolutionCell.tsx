import MathText from '../../../ui/MathText'
import type { ExamPaperQuestion } from '../../ai-assistant/exam-format'

/**
 * Under a question in the list: its explanation, and what still needs the author. The right option is already marked
 * among the options, so the answer is only spelled out when none is chosen.
 */
export default function QuizSolutionCell({ question }: { question: ExamPaperQuestion }) {
  const explanation = question.explanation.trim()
  const unanswered = question.options.length > 0 && !question.options.some((option) => option.correct)
  if (!explanation && !unanswered && !question.needsReview) return null
  return (
    // Lined up with the question's text, past its number.
    <div className="flex min-w-0 flex-col items-start gap-1.5 pl-19">
      {unanswered && <p className="m-0 rounded-md bg-badge-warning-bg px-2 text-sm text-badge-warning-text">Chưa chọn đáp án đúng</p>}
      {question.needsReview && (
        <p className="m-0 rounded-md bg-badge-warning-bg px-2 text-sm text-badge-warning-text">
          Cần rà soát{question.reasons[0] ? `: ${question.reasons[0]}` : ''}
        </p>
      )}
      {explanation && (
        <p className="m-0 whitespace-pre-wrap break-words text-text-secondary">
          <strong className="font-semibold text-text-primary">Giải thích. </strong><MathText>{explanation}</MathText>
        </p>
      )}
    </div>
  )
}