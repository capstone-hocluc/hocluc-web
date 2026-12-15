import type { QuizReviewQuestion } from '../../../services/assessmentService'
import { isMultipleChoice, pickedOptionIds } from '../../../lib/quiz-answers'
import { bySequence } from '../../../lib/sequence'
import { optionColumns } from '../../management/quiz/paper-layout'
import MathText from '../../ui/MathText'
import OptionLetter from '../OptionLetter'
import PaperText from './PaperText'
import { reviewVerdict, type ReviewVerdict } from './review-verdict'
import styles from './AttemptPaper.module.css'

const VERDICT_TEXT: Record<ReviewVerdict, string> = { correct: 'Đúng', incorrect: 'Sai', unanswered: 'Chưa làm' }

/**
 * A graded question as marked on the paper: the verdict in the margin, the right options' bubbles green, a wrong pick
 * red, each labelled in words too, then the solution under the options. Only shown when answers may be revealed.
 */
function ReviewPaperQuestion({ question, number }: { question: QuizReviewQuestion; number: number }) {
  const verdict = reviewVerdict(question)
  const picked = pickedOptionIds(question)
  const multiple = isMultipleChoice(question.questionType ?? '')
  const options = bySequence(question.options)

  return (
    <article aria-label={`Câu ${number}`}>
      <PaperText text={question.questionText} className="quiz-paper-stem"
        lead={<>
          <span className={styles.verdict} data-verdict={verdict}>{VERDICT_TEXT[verdict]}</span>
          <strong>Câu {number}:</strong>{' '}
        </>}
        tail={multiple && <span className={styles.hint}> (Chọn tất cả đáp án đúng)</span>} />
      {question.imageUrl && <img src={question.imageUrl} alt={`Hình minh hoạ câu ${number}`} draggable={false} />}
      <ul className={styles.options} aria-label={`Đáp án câu ${number}`}
        data-columns={optionColumns(options.map(option => ({
          // The words after an option take room too, so columns are chosen with them in.
          text: option.optionText + (picked.includes(option.optionId) ? ' Bạn chọn' : option.correct ? ' Đáp án đúng' : ''),
        })))}>
        {options.map((option, index) => {
          const chosen = picked.includes(option.optionId)
          const mark = option.correct ? (chosen ? 'right' : 'missed') : chosen ? 'wrong' : undefined
          return (
            <li key={option.optionId} className={styles.reviewChoice} data-mark={mark}>
              <OptionLetter index={index} shape={multiple ? 'square' : 'round'} />
              <span className="min-w-0 flex-1">
                <MathText>{option.optionText}</MathText>
                {chosen && <span className={styles.mark}>Bạn chọn</span>}
                {option.correct && !chosen && <span className={styles.mark}>Đáp án đúng</span>}
              </span>
            </li>
          )
        })}
      </ul>
      {question.explanation && (
        <PaperText text={question.explanation} className={styles.solution} lead={<><strong>Lời giải:</strong>{' '}</>} />
      )}
    </article>
  )
}

export default ReviewPaperQuestion
