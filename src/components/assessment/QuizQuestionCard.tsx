import type { QuizQuestion } from '../../services/assessmentService'
import { isMultipleChoice, isSinglePick } from '../../lib/quiz-answers'
import { cn } from '../../lib/cn'
import Card from '../ui/Card'
import StatusBadge from '../ui/StatusBadge'
import MathText from '../ui/MathText'
import MultipleChoiceOptions from './MultipleChoiceOptions'
import SingleChoiceOptions from './SingleChoiceOptions'

interface QuizQuestionCardProps {
  question: QuizQuestion
  index: number
  total: number
  selectedOptionIds: string[]
  saving: boolean
  saveFailed: boolean
  disabled: boolean
  onChange: (optionIds: string[]) => void
}

function QuizQuestionCard({
  question,
  index,
  total,
  selectedOptionIds,
  saving,
  saveFailed,
  disabled,
  onChange,
}: QuizQuestionCardProps) {
  const saveState = saving
    ? { text: 'Đang lưu...', className: 'text-text-secondary' }
    : saveFailed
      ? { text: 'Đáp án chưa lưu', className: 'text-badge-danger-text' }
      : selectedOptionIds.length
        ? { text: 'Đã lưu', className: 'text-badge-success-text' }
        : null
  const answerLabel = `Đáp án câu ${index + 1}`

  return (
    <Card as="article" aria-label={`Câu ${index + 1}`} variant="panel" padding="none" radius="xl" className="p-6 max-[640px]:p-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <StatusBadge tone="assessment" className="px-3.5 py-1 text-sm">
          Câu {index + 1}/{total}
        </StatusBadge>
        {saveState && (
          <span aria-live="polite" className={cn('text-sm font-bold', saveState.className)}>
            {saveState.text}
          </span>
        )}
      </div>

      {question.imageUrl && (
        <img
          className="mb-4 max-w-full rounded-xl border border-line-card"
          src={question.imageUrl}
          alt=""
        />
      )}

      <p className="mb-6 text-lg leading-[1.6] font-semibold text-text-heading max-[640px]:text-[17px]">
        <MathText>{question.questionText}</MathText>
      </p>

      {isMultipleChoice(question.questionType) ? (
        <MultipleChoiceOptions label={answerLabel} options={question.options} value={selectedOptionIds}
          disabled={disabled} onChange={onChange} />
      ) : isSinglePick(question.questionType) ? (
        <SingleChoiceOptions label={answerLabel} options={question.options} value={selectedOptionIds[0] ?? null}
          disabled={disabled} onChange={(optionId) => onChange([optionId])} />
      ) : (
        <p className="text-sm text-text-secondary">Loại câu hỏi này chưa được hỗ trợ.</p>
      )}
    </Card>
  )
}

export default QuizQuestionCard
