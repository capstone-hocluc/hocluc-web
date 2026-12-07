import type { QuizQuestion } from '../../services/assessmentService'
import { isMultipleChoice, isSinglePick } from '../../lib/quiz-answers'
import MultipleChoiceOptions from './MultipleChoiceOptions'
import SingleChoiceOptions from './SingleChoiceOptions'
import PaperText from './paper/PaperText'
import styles from './paper/AttemptPaper.module.css'

interface QuizQuestionCardProps {
  question: QuizQuestion
  index: number
  selectedOptionIds: string[]
  saving: boolean
  saveFailed: boolean
  disabled: boolean
  onChange: (optionIds: string[]) => void
}

// One question as printed on the paper: "Câu n:", the stem, a figure, then the options. Styled by the sheet around it.
function QuizQuestionCard({ question, index, selectedOptionIds, saving, saveFailed, disabled, onChange }: QuizQuestionCardProps) {
  const number = index + 1
  const saveState = saving
    ? { text: 'Đang lưu...', tone: 'saving' }
    : saveFailed
      ? { text: 'Chưa lưu', tone: 'failed' }
      : selectedOptionIds.length ? { text: 'Đã lưu', tone: 'ok' } : null
  const answerLabel = `Đáp án câu ${number}`
  const multiple = isMultipleChoice(question.questionType)

  return (
    <article aria-label={`Câu ${number}`}>
      <PaperText text={question.questionText} className="quiz-paper-stem"
        lead={<>
          {saveState && <span aria-live="polite" className={styles.save} data-tone={saveState.tone}>{saveState.text}</span>}
          <strong>Câu {number}:</strong>{' '}
        </>}
        tail={multiple && <span className={styles.hint}> (Chọn tất cả đáp án đúng)</span>} />
      {question.imageUrl && <img src={question.imageUrl} alt={`Hình minh hoạ câu ${number}`} draggable={false} />}
      {multiple ? (
        <MultipleChoiceOptions label={answerLabel} options={question.options} value={selectedOptionIds}
          disabled={disabled} onChange={onChange} />
      ) : isSinglePick(question.questionType) ? (
        <SingleChoiceOptions label={answerLabel} options={question.options} value={selectedOptionIds[0] ?? null}
          disabled={disabled} onChange={(optionId) => onChange([optionId])} />
      ) : (
        <p className={styles.hint}>Loại câu hỏi này chưa được hỗ trợ.</p>
      )}
    </article>
  )
}

export default QuizQuestionCard
