import type { QuizReviewQuestion, QuizReviewRewatch } from '../../../services/assessmentService'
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
function rewatchText(rewatch: QuizReviewRewatch) {
  const where = rewatch.videoTitle && rewatch.videoTitle !== rewatch.lessonTitle
    ? `${rewatch.lessonTitle} · ${rewatch.videoTitle}` : rewatch.lessonTitle
  if (rewatch.matchedBy === 'MARKER' && rewatch.second != null)
    return `${where}, từ phút ${Math.floor(rewatch.second / 60)}:${String(rewatch.second % 60).padStart(2, '0')}`
  return where
}

function ReviewPaperQuestion({ question, number, onRewatch }: {
  question: QuizReviewQuestion
  number: number
  /** Opens the lesson (and video minute) the mistake points back to. */
  onRewatch?: (rewatch: QuizReviewRewatch) => void
}) {
  const mistake = question.mistake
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
      {mistake && (mistake.errorName || mistake.microSkillName || mistake.rewatch) && (
        <aside className={styles.solution} aria-label={`Gợi ý ôn lại câu ${number}`}>
          {mistake.errorName && <p><strong>Lỗi bạn mắc:</strong> {mistake.errorName}</p>}
          {mistake.microSkillName && <p><strong>Cần ôn:</strong> {mistake.microSkillName}</p>}
          {mistake.rewatch && (
            <p>
              <strong>{mistake.rewatch.matchedBy === 'SKILL' ? 'Học lại:' : 'Xem lại:'}</strong>{' '}
              {onRewatch
                ? <button type="button" className="font-medium text-primary underline underline-offset-2" onClick={() => onRewatch(mistake.rewatch!)}>
                  {rewatchText(mistake.rewatch)}
                </button>
                : rewatchText(mistake.rewatch)}
            </p>
          )}
        </aside>
      )}
      {question.explanation && (
        <PaperText text={question.explanation} className={styles.solution} lead={<><strong>Lời giải:</strong>{' '}</>} />
      )}
    </article>
  )
}

export default ReviewPaperQuestion
