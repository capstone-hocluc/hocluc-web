import { CheckCircle2, XCircle } from '../console/icons'
import type { QuizReviewQuestion } from '../../services/assessmentService'
import { pickedOptionIds } from '../../lib/quiz-answers'
import { bySequence } from '../../lib/sequence'
import { cn } from '../../lib/cn'
import Card from '../ui/Card'
import StatusBadge from '../ui/StatusBadge'
import MathText from '../ui/MathText'
import ReviewOptionRow from './ReviewOptionRow'

interface QuizReviewQuestionCardProps {
  question: QuizReviewQuestion
  index: number
}

// Only ever rendered when the caller has already confirmed showAnswers is
// true - this component always reveals correctness, by design.
function QuizReviewQuestionCard({ question, index }: QuizReviewQuestionCardProps) {
  const verdict = !question.answered ? 'unanswered' : question.correct ? 'correct' : 'incorrect'
  const picked = pickedOptionIds(question)

  return (
    <Card
      variant="panel"
      padding="none"
      radius="xl"
      className={cn(
        'p-6 max-[640px]:p-4',
        verdict === 'correct' && 'border-success',
        verdict === 'incorrect' && 'border-danger-line'
      )}
    >
      <div className="mb-3 flex flex-wrap items-center gap-2.5">
        <span className="grid size-9 place-items-center rounded-xl bg-surface-brand text-base font-bold text-primary-text">
          {index + 1}
        </span>
        <span className="text-base font-semibold text-text-heading">Câu {index + 1}</span>
        {question.categoryName && (
          <StatusBadge tone="primary" size="sm" className="font-bold">
            {question.categoryName}
          </StatusBadge>
        )}
        <StatusBadge
          tone={verdict === 'correct' ? 'success' : verdict === 'incorrect' ? 'danger' : 'neutral'}
          size="sm"
          className="ml-auto px-3 py-1 text-xs font-semibold"
        >
          {verdict === 'correct' && <CheckCircle2 size={14} />}
          {verdict === 'incorrect' && <XCircle size={14} />}
          {verdict === 'correct' ? 'Đúng' : verdict === 'incorrect' ? 'Sai' : 'Chưa trả lời'}
        </StatusBadge>
      </div>

      {question.imageUrl && (
        <img
          className="mb-3 max-w-full rounded-xl border border-line-card"
          src={question.imageUrl}
          alt=""
        />
      )}

      <p className="mb-4 text-base leading-[1.6] font-bold text-text-heading">
        <MathText>{question.questionText}</MathText>
      </p>

      <div className="flex flex-col gap-2.5">
        {bySequence(question.options).map((option, optionIndex) => (
          <ReviewOptionRow key={option.optionId} option={option} index={optionIndex} picked={picked.includes(option.optionId)} />
        ))}
      </div>

      {question.explanation && (
        <div className="mt-4 rounded-xl border border-line-brand bg-surface-brand px-4 py-3.5 text-[15px]">
          <strong className="mb-1 block font-bold text-text-heading">Giải thích</strong>
          <p className="leading-[1.6] text-text-body"><MathText>{question.explanation}</MathText></p>
        </div>
      )}
    </Card>
  )
}

export default QuizReviewQuestionCard
